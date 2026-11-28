import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser, requireRole } from "../lib/auth";
import { notFound } from "../lib/errors";
import { UUID_PATTERN } from "../lib/validation";

async function requireAdmin(authorization: string | undefined) {
  const user = (await getCurrentUser(authorization))!;
  requireRole(user, "admin");
  return user;
}

export const adminReviewQueue = new Elysia({ prefix: "/admin" })
  .get("/review-queue", async ({ headers, query }) => {
    await requireAdmin(headers.authorization);
    const [data] = await sqlClient`
      WITH targets AS (
        SELECT 'event'::text AS type,e.id,e.title,COALESCE(o.display_name,o.name) AS organizer,
          CASE WHEN e.version>1 THEN 'イベント情報の更新' ELSE '新規公開イベント' END AS reason,
          e.updated_at AS changed
        FROM events e JOIN organizers o ON o.id=e.organizer_id
        WHERE e.status='published' AND o.status='active'
        UNION ALL
        SELECT 'organizer',o.id,o.name,o.name,
          CASE WHEN o.updated_at>o.created_at THEN '主催者情報の更新' ELSE '新規主催者' END,o.updated_at
        FROM organizers o WHERE o.status='active'
      ), pending AS (
        SELECT t.*,COALESCE(latest.action='review_started',false) AS started
        FROM targets t LEFT JOIN LATERAL (
          SELECT action FROM moderation_actions m
          WHERE m.target_id=t.id AND m.target_type=t.type AND m.created_at>=t.changed
          AND m.action IN ('review_started','reviewed')
          ORDER BY m.created_at DESC,id DESC LIMIT 1
        ) latest ON true
        WHERE latest.action IS DISTINCT FROM 'reviewed'
        UNION ALL
        SELECT 'report',e.id,e.title,COALESCE(o.display_name,o.name),
          'イベントの通報（'||count(*)||'件）', max(r.created_at), bool_and(r.status='reviewing')
        FROM event_reports r JOIN events e ON e.id=r.event_id JOIN organizers o ON o.id=e.organizer_id
        WHERE r.status<>'reviewed' GROUP BY e.id,o.id
      )
      SELECT count(*) FILTER (WHERE NOT started)::int AS pending,
        count(*) FILTER (WHERE started)::int AS "inProgress",
        (SELECT count(*)::int FROM moderation_actions
          WHERE action<>'review_started'
          AND created_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Tokyo') AT TIME ZONE 'Asia/Tokyo')) +
        (SELECT count(*)::int FROM event_reports WHERE status='reviewed'
          AND reviewed_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Tokyo') AT TIME ZONE 'Asia/Tokyo')) AS "completedToday",
        COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM
          (SELECT id,type,title,organizer,reason,started FROM pending
            WHERE NOT ${query.reportsOnly ?? false} OR type='report'
            ORDER BY (type='report') DESC,started DESC,changed DESC,id LIMIT 100) r),'[]'::jsonb) AS items
      FROM pending`;
    return { data };
  }, {
    query: t.Object({ reportsOnly: t.Optional(t.BooleanString()) }),
  })
  .post("/review-starts", async ({ body, headers, set }) => {
    const actor = await requireAdmin(headers.authorization);
    await sqlClient.begin(async (tx) => {
      const target = body.targetType === "event"
        ? await tx`SELECT updated_at FROM events WHERE id=${body.targetId} FOR UPDATE`
        : await tx`SELECT updated_at FROM organizers WHERE id=${body.targetId} FOR UPDATE`;
      if (!target[0]) throw notFound();
      const [latest] = await tx`SELECT action FROM moderation_actions
        WHERE target_type=${body.targetType} AND target_id=${body.targetId}
        AND created_at>=${target[0].updated_at} AND action IN ('review_started','reviewed')
        ORDER BY created_at DESC,id DESC LIMIT 1`;
      if (!latest) await tx`INSERT INTO moderation_actions(actor_user_id,target_type,target_id,action)
        VALUES (${actor.id},${body.targetType},${body.targetId},'review_started')`;
    });
    set.status = 204;
  }, {
    body: t.Object({ targetId: t.String({ pattern: UUID_PATTERN }), targetType: t.Union([t.Literal("event"), t.Literal("organizer")]) }),
  });
