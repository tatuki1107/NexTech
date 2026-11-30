import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { assertAllowedOrigin, hashToken, randomToken, REFRESH_COOKIE_NAME } from "../lib/auth";
import { ApiError } from "../lib/errors";
import { assertRateLimit } from "../lib/rate-limit";
import { createAccountLink, requireAccountMail, sendAccountMail } from "../services/account-mail";
import { env } from "../env";

const updatePath = {
  participant: "/password-reset/update",
  organizer: "/organizer/password-reset/update",
  admin: "/admin/password-reset/update",
};

async function requestReset(email: string, role: keyof typeof updatePath) {
  const [user] = await sqlClient`SELECT id FROM users WHERE lower(email)=${email} AND status='active' AND deleted_at IS NULL`;
  if (!user) return;
  const token = randomToken();
  const hash = await hashToken(token);
  await sqlClient`INSERT INTO account_password_resets (user_id,token_hash,expires_at)
    VALUES (${user.id},${hash},now()+interval '30 minutes')
    ON CONFLICT (user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at`;
  const link = createAccountLink(updatePath[role], token);
  try {
    await sendAccountMail({
      to: email, kind: "password-reset", subject: "NexTech パスワード再設定",
      text: "パスワードを再設定するには、30分以内に次のリンクを開いてください。\n" + link,
    });
  } catch (error) {
    await sqlClient`DELETE FROM account_password_resets WHERE user_id=${user.id} AND token_hash=${hash}`;
    throw error;
  }
}

export const passwordResetRoutes = new Elysia({ prefix: "/auth/password-reset" })
  .post("/request", async ({ body, headers, request, server, set }) => {
    assertAllowedOrigin(headers.origin);
    requireAccountMail();
    const email = body.email.trim().toLowerCase();
    const emailHash = await hashToken(email);
    const ip = server?.requestIP(request)?.address ?? "unknown";
    assertRateLimit("password-reset-request-ip:" + ip, 60, 3_600_000);
    assertRateLimit("password-reset-request-account:" + emailHash, 3, 3_600_000);
    // A generic response with no account-dependent delivery work on the request path avoids exposing account existence.
    void requestReset(email, body.role).catch(() => console.warn("account_password_reset_delivery_failed"));
    set.status = 202;
    return { data: { accepted: true } };
  }, {
    body: t.Object({
      email: t.String({ format: "email", maxLength: 254 }),
      role: t.Union([t.Literal("participant"), t.Literal("organizer"), t.Literal("admin")]),
    }),
  })
  .post("/confirm", async ({ body, headers, request, server, cookie, set }) => {
    assertAllowedOrigin(headers.origin);
    const ip = server?.requestIP(request)?.address ?? "unknown";
    assertRateLimit("password-reset-confirm-ip:" + ip, 60, 3_600_000);
    const hash = await hashToken(body.token);
    if (!(await sqlClient`SELECT 1 FROM account_password_resets WHERE token_hash=${hash} AND expires_at>now()`).length)
      throw new ApiError(422, "BUSINESS_RULE_ERROR", "この再設定リンクは無効か、有効期限が切れています。");
    const passwordHash = await Bun.password.hash(body.password, "argon2id");
    await sqlClient.begin(async (tx) => {
      const [reset] = await tx`DELETE FROM account_password_resets WHERE token_hash=${hash} AND expires_at>now() RETURNING user_id`;
      if (!reset) throw new ApiError(422, "BUSINESS_RULE_ERROR", "この再設定リンクは無効か、有効期限が切れています。");
      const updated = await tx`UPDATE users SET password_hash=${passwordHash},credential_version=credential_version+1,updated_at=now()
        WHERE id=${reset.user_id} AND status='active' AND deleted_at IS NULL RETURNING id`;
      if (!updated.length) throw new ApiError(422, "BUSINESS_RULE_ERROR", "この再設定リンクは利用できません。");
      await tx`UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=${reset.user_id}`;
      await tx`INSERT INTO operation_logs (actor_user_id,action,resource_type,resource_id)
        VALUES (${reset.user_id},'auth.password_reset','user',${reset.user_id})`;
    });
    cookie[REFRESH_COOKIE_NAME].set({ value: "", httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax", path: "/api/v1/auth", maxAge: 0 });
    set.status = 204;
  }, {
    body: t.Object({ token: t.String({ pattern: "^[A-Za-z0-9_-]{43}$" }), password: t.String({ minLength: 8, maxLength: 200 }) }),
  });
