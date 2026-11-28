
import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser, hashToken, randomToken } from "../lib/auth";
import { ApiError, notFound } from "../lib/errors";
import { assertRateLimit } from "../lib/rate-limit";
import { pagination, UUID_PATTERN } from "../lib/validation";
import { requireOrganizerAccess } from "../services/access";
import { createAccountLink, requireAccountMail, sendAccountMail } from "../services/account-mail";

const organizerParams = t.Object({ organizerId: t.String({ pattern: UUID_PATTERN }) });
const invitationParams = t.Object({ ...organizerParams.properties, invitationId: t.String({ pattern: UUID_PATTERN }) });
const roleSchema = t.Union([t.Literal("editor"), t.Literal("viewer")]);
const statusSchema = t.Union([t.Literal("pending"), t.Literal("expired"), t.Literal("accepted"), t.Literal("revoked")]);

async function invitationActor(authorization: string | undefined, organizerId: string) {
  const actor = (await getCurrentUser(authorization))!;
  await requireOrganizerAccess(actor, organizerId, "members");
  return actor;
}

async function sendInvitation(email: string, organizerName: string, token: string) {
  const link = createAccountLink("/organizer/invitation", token);
  await sendAccountMail({
    to: email, kind: "organizer-invite", subject: "NexTech チームへの招待",
    text: organizerName + " からの招待です。7日以内に次のリンクを開き、招待されたメールアドレスで参加してください。\n" + link,
  });
}

export const organizerInvitationRoutes = new Elysia()
  .get("/organizers/:organizerId/invitations", async ({ headers, params, query }) => {
    await invitationActor(headers.authorization, params.organizerId);
    const page = pagination(query.page, query.perPage);
    const [result] = await sqlClient`
      WITH invitations AS (
        SELECT id,email,member_role AS role,delivered_at AS "sentAt",expires_at AS "expiresAt",
          CASE WHEN revoked_at IS NOT NULL THEN 'revoked' WHEN accepted_at IS NOT NULL THEN 'accepted'
            WHEN expires_at<=now() THEN 'expired' ELSE 'pending' END AS status
        FROM organizer_invitations WHERE organizer_id=${params.organizerId} AND delivered_at IS NOT NULL
      ), filtered AS (SELECT * FROM invitations WHERE status=COALESCE(${query.status ?? null}::text,status))
      SELECT (SELECT count(*)::int FROM filtered) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(rows) ORDER BY "sentAt" DESC,id) FROM
          (SELECT * FROM filtered ORDER BY "sentAt" DESC,id LIMIT ${page.perPage} OFFSET ${page.offset}) rows),'[]'::jsonb) AS data`;
    return { data: result.data, pagination: { page: page.page, perPage: page.perPage, total: result.total } };
  }, {
    params: organizerParams,
    query: t.Object({ status: t.Optional(statusSchema), page: t.Optional(t.Numeric()), perPage: t.Optional(t.Numeric()) }),
  })
  .post("/organizers/:organizerId/invitations", async ({ headers, params, body, set }) => {
    const actor = await invitationActor(headers.authorization, params.organizerId);
    requireAccountMail();
    assertRateLimit("organizer-invite:" + params.organizerId, 20, 3_600_000);
    const email = body.email.trim().toLowerCase();
    const raw = randomToken();
    const hash = await hashToken(raw);
    const invite = await sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT id,name FROM organizers WHERE id=${params.organizerId} AND status='active' FOR UPDATE`;
      if (!organization) throw notFound("有効な組織が見つかりません。");
      const [member] = await tx`SELECT 1 FROM users u WHERE lower(u.email)=${email} AND
        (u.id=(SELECT owner_user_id FROM organizers WHERE id=${params.organizerId}) OR EXISTS (
          SELECT 1 FROM organizer_members m WHERE m.organizer_id=${params.organizerId} AND m.user_id=u.id))`;
      if (member) throw new ApiError(409, "CONFLICT", "このメールアドレスは組織に参加しています。");
      const [pending] = await tx`SELECT 1 FROM organizer_invitations WHERE organizer_id=${params.organizerId}
        AND email=${email} AND delivered_at IS NOT NULL AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now()`;
      if (pending) throw new ApiError(409, "CONFLICT", "送信済みの招待があります。招待管理から再送してください。");
      const [created] = await tx`INSERT INTO organizer_invitations (organizer_id,email,member_role,token_hash,created_by,expires_at)
        VALUES (${params.organizerId},${email},${body.role},${hash},${actor.id},now()+interval '7 days') RETURNING id`;
      await sendInvitation(email, String(organization.name), raw);
      const [sent] = await tx`UPDATE organizer_invitations SET delivered_at=clock_timestamp(),expires_at=clock_timestamp()+interval '7 days'
        WHERE id=${created.id} RETURNING id,expires_at AS "expiresAt"`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${actor.id},'organizer.invited','organizer',${params.organizerId})`;
      return sent;
    });
    set.status = 201;
    return { data: { id: invite.id, email, role: body.role, expiresAt: invite.expiresAt } };
  }, {
    params: organizerParams,
    body: t.Object({ role: roleSchema, email: t.String({ format: "email", maxLength: 254 }) }),
  })
  .post("/organizers/:organizerId/invitations/:invitationId/resend", async ({ headers, params, set }) => {
    const actor = await invitationActor(headers.authorization, params.organizerId);
    requireAccountMail();
    assertRateLimit("organizer-invite:" + params.organizerId, 20, 3_600_000);
    const raw = randomToken();
    const hash = await hashToken(raw);
    await sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT name FROM organizers WHERE id=${params.organizerId} AND status='active' FOR UPDATE`;
      if (!organization) throw notFound("有効な組織が見つかりません。");
      const [invite] = await tx`SELECT email,accepted_at,revoked_at FROM organizer_invitations
        WHERE id=${params.invitationId} AND organizer_id=${params.organizerId} AND delivered_at IS NOT NULL FOR UPDATE`;
      if (!invite) throw notFound("招待が見つかりません。");
      if (invite.accepted_at || invite.revoked_at) throw new ApiError(409, "CONFLICT", "この招待は再送できません。");
      const [other] = await tx`SELECT 1 FROM organizer_invitations WHERE organizer_id=${params.organizerId}
        AND id<>${params.invitationId} AND email=${invite.email} AND delivered_at IS NOT NULL
        AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now()`;
      if (other) throw new ApiError(409, "CONFLICT", "同じ宛先に有効な招待があります。有効な招待を再送してください。");
      await sendInvitation(String(invite.email), String(organization.name), raw);
      await tx`UPDATE organizer_invitations SET token_hash=${hash},delivered_at=clock_timestamp(),
        expires_at=clock_timestamp()+interval '7 days' WHERE id=${params.invitationId}`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${actor.id},'organizer.invitation_resent','organizer',${params.organizerId})`;
    });
    set.status = 204;
  }, { params: invitationParams })
  .delete("/organizers/:organizerId/invitations/:invitationId", async ({ headers, params, set }) => {
    const actor = await invitationActor(headers.authorization, params.organizerId);
    await sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT id FROM organizers WHERE id=${params.organizerId} AND status='active' FOR UPDATE`;
      if (!organization) throw notFound("有効な組織が見つかりません。");
      const [invite] = await tx`SELECT revoked_at,accepted_at,expires_at<=now() AS expired FROM organizer_invitations
        WHERE id=${params.invitationId} AND organizer_id=${params.organizerId} AND delivered_at IS NOT NULL FOR UPDATE`;
      if (!invite) throw notFound("招待が見つかりません。");
      if (invite.revoked_at) return;
      if (invite.accepted_at || invite.expired) throw new ApiError(409, "CONFLICT", "この招待は取り消せません。");
      await tx`UPDATE organizer_invitations SET revoked_at=now() WHERE id=${params.invitationId}`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${actor.id},'organizer.invitation_revoked','organizer',${params.organizerId})`;
    });
    set.status = 204;
  }, { params: invitationParams })
  .post("/organizer-invitations/accept", async ({ headers, body }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    assertRateLimit("organizer-invitation-accept:" + user.id, 20, 3_600_000);
    const hash = await hashToken(body.token);
    return sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT o.id FROM organizers o JOIN organizer_invitations i ON i.organizer_id=o.id
        WHERE i.token_hash=${hash} AND i.email=lower(${user.email}) AND o.status='active' FOR UPDATE OF o`;
      if (!organization) throw notFound("招待が無効、期限切れ、または別のメールアドレス宛てです。");
      const [invite] = await tx`SELECT i.id,i.organizer_id AS "organizerId",i.member_role AS "memberRole"
        FROM organizer_invitations i WHERE i.token_hash=${hash} AND i.email=lower(${user.email}) AND i.expires_at>now()
        AND i.delivered_at IS NOT NULL AND i.accepted_at IS NULL AND i.revoked_at IS NULL FOR UPDATE`;
      if (!invite) throw notFound("招待が無効、期限切れ、または別のメールアドレス宛てです。");
      await tx`INSERT INTO organizer_members (organizer_id,user_id,member_role)
        VALUES (${invite.organizerId},${user.id},${invite.memberRole}) ON CONFLICT DO NOTHING`;
      await tx`INSERT INTO user_roles (user_id,role_code) VALUES (${user.id},'organizer') ON CONFLICT DO NOTHING`;
      await tx`UPDATE organizer_invitations SET accepted_at=now()
        WHERE organizer_id=${invite.organizerId} AND email=lower(${user.email}) AND accepted_at IS NULL AND revoked_at IS NULL`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${user.id},'organizer.invitation_accepted','organizer',${invite.organizerId})`;
      return { data: { organizerId: invite.organizerId } };
    });
  }, {
    body: t.Object({ token: t.String({ pattern: "^[A-Za-z0-9_-]{43}$" }) }),
  });
