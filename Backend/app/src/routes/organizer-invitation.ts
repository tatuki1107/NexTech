import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser, hashToken, randomToken } from "../lib/auth";
import { ApiError, notFound } from "../lib/errors";
import { assertRateLimit } from "../lib/rate-limit";
import { UUID_PATTERN } from "../lib/validation";
import { requireOrganizerAccess } from "../services/access";
import { createAccountLink, requireAccountMail, sendAccountMail } from "../services/account-mail";

const roleSchema = t.Union([t.Literal("editor"), t.Literal("viewer")]);

export const organizerInvitationRoutes = new Elysia()
  .post("/organizers/:organizerId/invitations", async ({ headers, params, body, set }) => {
    const actor = (await getCurrentUser(headers.authorization))!;
    await requireOrganizerAccess(actor, params.organizerId, "members");
    requireAccountMail();
    assertRateLimit("organizer-invite:" + params.organizerId, 20, 3_600_000);
    const email = body.email.trim().toLowerCase();
    const raw = randomToken();
    const hash = await hashToken(raw);
    const [invite] = await sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT id,name FROM organizers WHERE id=${params.organizerId} AND status='active' FOR UPDATE`;
      if (!organization) throw notFound("有効な組織が見つかりません。");
      const [member] = await tx`SELECT 1 FROM organizer_members m JOIN users u ON u.id=m.user_id
        WHERE m.organizer_id=${organization.id} AND lower(u.email)=${email}`;
      if (member) throw new ApiError(409, "CONFLICT", "このメールアドレスは組織に参加しています。");
      const [created] = await tx`INSERT INTO organizer_invitations (organizer_id,email,member_role,token_hash,created_by,expires_at)
        VALUES (${organization.id},${email},${body.role},${hash},${actor.id},now()+interval '7 days')
        RETURNING id,expires_at AS "expiresAt"`;
      return [{ id: String(created.id), expiresAt: created.expiresAt, name: String(organization.name) }];
    });
    const link = createAccountLink("/organizer/invitation", raw);
    try {
      await sendAccountMail({
        to: email, kind: "organizer-invite", subject: "NexTech チームへの招待",
        text: invite.name + " からの招待です。7日以内に次のリンクを開き、招待されたメールアドレスで参加してください。\n" + link,
      });
    } catch (error) {
      await sqlClient`DELETE FROM organizer_invitations WHERE id=${invite.id} AND delivered_at IS NULL`;
      throw error;
    }
    await sqlClient.begin(async (tx) => {
      await tx`UPDATE organizer_invitations SET delivered_at=now() WHERE id=${invite.id}`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${actor.id},'organizer.invited','organizer',${params.organizerId})`;
    });
    set.status = 201;
    return { data: { id: invite.id, email, role: body.role, expiresAt: invite.expiresAt } };
  }, {
    params: t.Object({ organizerId: t.String({ pattern: UUID_PATTERN }) }),
    body: t.Object({ role: roleSchema, email: t.String({ format: "email", maxLength: 254 }) }),
  })
  .post("/organizer-invitations/accept", async ({ headers, body }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    assertRateLimit("organizer-invitation-accept:" + user.id, 20, 3_600_000);
    const hash = await hashToken(body.token);
    return sqlClient.begin(async (tx) => {
      const [organization] = await tx`SELECT o.id FROM organizers o JOIN organizer_invitations i ON i.organizer_id=o.id
        WHERE i.token_hash=${hash} AND i.email=lower(${user.email}) AND o.status='active' FOR UPDATE OF o`;
      if (!organization) throw notFound("招待が無効、期限切れ、または別のメールアドレス宛てです。");
      const [invite] = await tx`SELECT i.id,i.organizer_id AS "organizerId",i.member_role AS "memberRole"
        FROM organizer_invitations i JOIN organizers o ON o.id=i.organizer_id AND o.status='active'
        WHERE i.token_hash=${hash} AND i.email=lower(${user.email}) AND i.expires_at>now()
        AND i.delivered_at IS NOT NULL AND i.accepted_at IS NULL FOR UPDATE OF i`;
      if (!invite) throw notFound("招待が無効、期限切れ、または別のメールアドレス宛てです。");
      await tx`INSERT INTO organizer_members (organizer_id,user_id,member_role)
        VALUES (${invite.organizerId},${user.id},${invite.memberRole}) ON CONFLICT DO NOTHING`;
      await tx`INSERT INTO user_roles (user_id,role_code) VALUES (${user.id},'organizer') ON CONFLICT DO NOTHING`;
      await tx`UPDATE organizer_invitations SET accepted_at=now()
        WHERE organizer_id=${invite.organizerId} AND email=lower(${user.email}) AND accepted_at IS NULL`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${user.id},'organizer.invitation_accepted','organizer',${invite.organizerId})`;
      return { data: { organizerId: invite.organizerId } };
    });
  }, {
    body: t.Object({ token: t.String({ pattern: "^[A-Za-z0-9_-]{43}$" }) }),
  });
