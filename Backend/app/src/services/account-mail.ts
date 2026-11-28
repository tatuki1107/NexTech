import { env } from "../env";
import { ApiError } from "../lib/errors";

function parseUrl(value: string | undefined, name: string, originOnly = false) {
  if (!value) throw new Error(name + " is required for account email");
  const url = new URL(value);
  const local = env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.hash ||
      !(url.protocol === "https:" || (local && url.protocol === "http:")) ||
      (originOnly && (url.pathname !== "/" || url.search))) throw new Error(name + " is invalid");
  return url;
}

const endpoint = process.env.NEXTECH_MAIL_WEBHOOK_URL;
const token = process.env.NEXTECH_MAIL_WEBHOOK_TOKEN;
const publicOrigin = process.env.NEXTECH_PUBLIC_ORIGIN;
const mail = endpoint || token || publicOrigin
  ? {
      endpoint: parseUrl(endpoint, "NEXTECH_MAIL_WEBHOOK_URL"),
      origin: parseUrl(publicOrigin, "NEXTECH_PUBLIC_ORIGIN", true),
      token: token ?? "",
    }
  : null;
if (mail && !mail.token.trim()) throw new Error("NEXTECH_MAIL_WEBHOOK_TOKEN is required for account email");

export function requireAccountMail() {
  if (!mail) throw new ApiError(503, "SERVICE_UNAVAILABLE", "メール送信の設定が準備できていません。");
  return mail;
}

export function createAccountLink(path: string, value: string) {
  const { origin } = requireAccountMail();
  const url = new URL(path, origin);
  url.hash = new URLSearchParams({ token: value }).toString();
  return url.toString();
}

export async function sendAccountMail(message: {
  to: string;
  subject: string;
  text: string;
  kind: "password-reset" | "organizer-invite" | "support-contact";
  replyTo?: string;
  idempotencyKey?: string;
}) {
  const { endpoint, token } = requireAccountMail();
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
        ...(message.idempotencyKey ? { "idempotency-key": message.idempotencyKey } : {}),
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(8_000),
      redirect: "error",
    });
  } catch {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "メール送信サービスに接続できませんでした。");
  }
  if (!response.ok) throw new ApiError(503, "SERVICE_UNAVAILABLE", "メールを送信できませんでした。時間をおいて再度お試しください。");
}
