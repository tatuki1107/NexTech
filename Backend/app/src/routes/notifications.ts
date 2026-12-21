import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser } from "../lib/auth";
import { PARTICIPATION_URL_ELIGIBILITY_SQL } from "../services/participation-url";
import { notFound } from "../lib/errors";
import { pagination, UUID_PATTERN } from "../lib/validation";

const settingsSelect = `SELECT COALESCE(s.registration_updates,true) AS "registrationUpdates",
  COALESCE(s.event_reminders,true) AS "eventReminders", COALESCE(s.recommendations,false) AS recommendations
  FROM users u LEFT JOIN user_notification_settings s ON s.user_id=u.id WHERE u.id=$1`;

export const notificationRoutes = new Elysia({ prefix: "/me" })
  .get("/notification-settings", async ({ headers }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    const [settings] = await sqlClient.unsafe(settingsSelect, [user.id]);
    return { data: settings };
  })
  .patch(
    "/notification-settings",
    async ({ headers, body }) => {
      const user = (await getCurrentUser(headers.authorization))!;
      const [settings] = await sqlClient`INSERT INTO user_notification_settings
      (user_id,registration_updates,event_reminders,recommendations)
      VALUES (${user.id},${body.registrationUpdates ?? true},${body.eventReminders ?? true},${body.recommendations ?? false})
      ON CONFLICT (user_id) DO UPDATE SET
        registration_updates=COALESCE(${body.registrationUpdates ?? null},user_notification_settings.registration_updates),
        event_reminders=COALESCE(${body.eventReminders ?? null},user_notification_settings.event_reminders),
        recommendations=COALESCE(${body.recommendations ?? null},user_notification_settings.recommendations),updated_at=now()
      RETURNING registration_updates AS "registrationUpdates",event_reminders AS "eventReminders",recommendations`;
      return { data: settings };
    },
    {
      body: t.Object({
        registrationUpdates: t.Optional(t.Boolean()),
        eventReminders: t.Optional(t.Boolean()),
        recommendations: t.Optional(t.Boolean()),
      }),
    },
  )
  .get(
    "/notifications",
    async ({ headers, query, set }) => {
      set.headers["cache-control"] = "private, no-store";
      const user = (await getCurrentUser(headers.authorization))!;
      const { page, perPage, offset } = pagination(query.page, query.perPage);
      const unreadOnly = query.unreadOnly ?? false;
      const [counts] = await sqlClient`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE read_at IS NULL)::int AS unread FROM user_notifications
      WHERE user_id=${user.id}`;
      const rows = await sqlClient.unsafe(
        `SELECT n.id,n.event_id AS "eventId",n.kind,n.title,n.message,n.read_at AS "readAt",n.created_at AS "createdAt",
          (n.dedupe_key LIKE 'participation-url:%') AS "isParticipationUrlNotice",
          CASE WHEN n.dedupe_key LIKE 'participation-url:%' AND ${PARTICIPATION_URL_ELIGIBILITY_SQL}
            THEN e.online_url ELSE NULL END AS "onlineUrl",
          CASE WHEN n.dedupe_key LIKE 'participation-url:%' THEN e.end_at ELSE NULL END AS "onlineUrlAvailableUntil"
        FROM user_notifications n
        LEFT JOIN events e ON e.id=n.event_id LEFT JOIN organizers o ON o.id=e.organizer_id
        LEFT JOIN registrations r ON r.event_id=e.id AND r.user_id=n.user_id
        WHERE n.user_id=$2::uuid AND (NOT $3::boolean OR n.read_at IS NULL)
        ORDER BY n.created_at DESC,n.id DESC LIMIT $4 OFFSET $5`,
        [new Date().toISOString(), user.id, unreadOnly, perPage, offset],
      );
      return {
        data: rows,
        unreadCount: Number(counts.unread),
        pagination: {
          page,
          perPage,
          total: Number(unreadOnly ? counts.unread : counts.total),
        },
      };
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        perPage: t.Optional(t.Numeric()),
        unreadOnly: t.Optional(t.Boolean()),
      }),
    },
  )
  .put("/notifications/read-all", async ({ headers, set }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    await sqlClient`UPDATE user_notifications SET read_at=now() WHERE user_id=${user.id} AND read_at IS NULL`;
    set.status = 204;
  })
  .put(
    "/notifications/:notificationId/read",
    async ({ headers, params, set }) => {
      const user = (await getCurrentUser(headers.authorization))!;
      const rows =
        await sqlClient`UPDATE user_notifications SET read_at=COALESCE(read_at,now())
      WHERE id=${params.notificationId} AND user_id=${user.id} RETURNING id`;
      if (!rows.length) throw notFound("通知が見つかりません");
      set.status = 204;
    },
    {
      params: t.Object({ notificationId: t.String({ pattern: UUID_PATTERN }) }),
    },
  );
