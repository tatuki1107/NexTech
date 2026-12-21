
import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser, requireRole } from "../lib/auth";
import { ApiError, notFound } from "../lib/errors";
import { formatReceiptNumber } from "../lib/feedback-receipt";
import { assertRateLimit } from "../lib/rate-limit";
import { pagination, UUID_PATTERN } from "../lib/validation";

const uuid = t.String({ pattern: UUID_PATTERN });
const eventParams = t.Object({ eventId: uuid });
const reportReasons = t.Union([t.Literal("misleading"), t.Literal("inappropriate"), t.Literal("safety"), t.Literal("other")]);

type ReportListRow = {
  id: string;
  reason: string;
  details: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reporterReference: string | null;
  receiptSequence: number;
};

async function adminUser(authorization: string | undefined) {
  const user = (await getCurrentUser(authorization))!;
  requireRole(user, "admin");
  return user;
}

export const eventReportRoutes = new Elysia()
  .post("/events/:eventId/reports", async ({ headers, params, body, set }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    const details = body.details?.trim() ?? "";
    const { eventId } = params;
    const { requestId, reason } = body;
    const receipt = await sqlClient.begin(async (tx) => {
      const [previous] = await tx`SELECT id,event_id,reporter_id,reason,details,receipt_sequence,created_at FROM event_reports WHERE id=${requestId}`;
      if (previous) {
        if (previous.reporter_id === user.id && previous.event_id === eventId && previous.reason === reason && previous.details === details)
          return previous;
        throw new ApiError(409, "CONFLICT", "送信内容を確認してやり直してください。");
      }
      const [event] = await tx`SELECT e.id FROM events e JOIN organizers o ON o.id=e.organizer_id
        WHERE e.id=${eventId} AND e.status='published' AND e.visibility='public' AND o.status='active'`;
      if (!event) throw notFound("通報の対象となるイベントが見つかりません。");
      const [inserted] = await tx`INSERT INTO event_reports(id,event_id,reporter_id,reason,details)
        VALUES (${requestId},${eventId},${user.id},${reason},${details}) ON CONFLICT (id) DO NOTHING RETURNING id,receipt_sequence,created_at`;
      if (inserted) {
        // Only newly inserted reports consume the allowance. Concurrent retries wait
        // on the unique ID and then return the receipt without counting again.
        assertRateLimit("event-report:" + user.id, 12, 3_600_000);
        return inserted;
      }
      const [match] = await tx`SELECT id,receipt_sequence,created_at FROM event_reports WHERE id=${requestId} AND reporter_id=${user.id}
        AND event_id=${eventId} AND reason=${reason} AND details=${details}`;
      if (!match) throw new ApiError(409, "CONFLICT", "送信内容を確認してやり直してください。");
      return match;
    });
    set.status = 201;
    return { data: { id: receipt.id, receiptNumber: formatReceiptNumber("RPT", receipt.receipt_sequence, receipt.created_at) } };
  }, {
    params: eventParams,
    body: t.Object({ requestId: uuid, reason: reportReasons, details: t.Optional(t.String({ maxLength: 500 })) }),
  })
  .get("/admin/event-reports/:eventId", async ({ headers, params, query }) => {
    await adminUser(headers.authorization);
    const { page, perPage, offset } = pagination(query.page, query.perPage);
    const [event] = await sqlClient`SELECT e.id,e.title,e.status,e.start_at AS "startAt",e.end_at AS "endAt",
      COALESCE(o.display_name,o.name) AS organizer,
      (e.visibility='public' AND o.status='active') AS "isPublic" FROM events e JOIN organizers o ON o.id=e.organizer_id
      WHERE e.id=${params.eventId}`;
    if (!event) throw notFound("イベントが見つかりません。");
    const [result] = await sqlClient<{ total: number; reports: ReportListRow[] }[]>`
      SELECT (SELECT count(*)::int FROM event_reports WHERE event_id=${params.eventId}) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(reports) ORDER BY (status='reviewed'), "createdAt" DESC,id)
        FROM (SELECT id,reason,details,status,review_note AS "reviewNote",created_at AS "createdAt",reviewed_at AS "reviewedAt",
           receipt_sequence AS "receiptSequence", left(reporter_id::text,8) AS "reporterReference"
          FROM event_reports WHERE event_id=${params.eventId}
          ORDER BY (status='reviewed'),created_at DESC,id LIMIT ${perPage} OFFSET ${offset}) reports),'[]'::jsonb) AS reports`;
    const reports = result.reports.map(
      ({ receiptSequence, ...report }) => ({
        ...report,
        receiptNumber: formatReceiptNumber("RPT", receiptSequence, report.createdAt),
      }),
    );
    return { data: { event, reports }, pagination: { page, perPage, total: result.total } };
  }, {
    params: eventParams,
    query: t.Object({ page: t.Optional(t.Numeric()), perPage: t.Optional(t.Numeric()) }),
  })
  .patch("/admin/event-reports/:eventId/:reportId", async ({ headers, params, body, set }) => {
    const user = await adminUser(headers.authorization);
    const note = body.note?.trim() ?? "";
    if (body.status === "reviewed" && !note) throw new ApiError(400, "VALIDATION_ERROR", "対応メモを入力してください。");
    await sqlClient.begin(async (tx) => {
      const [report] = await tx`SELECT status,review_note FROM event_reports
        WHERE id=${params.reportId} AND event_id=${params.eventId} FOR UPDATE`;
      if (!report) throw notFound("通報が見つかりません。");
      if (report.status === body.status && (body.status === "reviewing" || report.review_note === note)) return;
      if (report.status === "reviewed") throw new ApiError(409, "CONFLICT", "この通報は対応済みです。");
      await tx`UPDATE event_reports SET status=${body.status},review_note=${note || null},
        reviewed_by=${user.id},reviewed_at=CASE WHEN ${body.status}='reviewed' THEN now() ELSE NULL END
        WHERE id=${params.reportId}`;
      const action = body.status === "reviewed" ? "event_report.reviewed" : "event_report.review_started";
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${user.id},${action},'event_report',${params.reportId})`;
    });
    set.status = 204;
  }, {
    params: t.Object({ ...eventParams.properties, reportId: uuid }),
    body: t.Object({ status: t.Union([t.Literal("reviewing"), t.Literal("reviewed")]), note: t.Optional(t.String({ maxLength: 500 })) }),
  });
