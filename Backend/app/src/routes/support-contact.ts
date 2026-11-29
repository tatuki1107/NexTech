
import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { ApiError } from "../lib/errors";
import { formatReceiptNumber } from "../lib/feedback-receipt";
import { assertRateLimit } from "../lib/rate-limit";
import { UUID_PATTERN } from "../lib/validation";
import { requireAccountMail, sendAccountMail } from "../services/account-mail";

const categories = {
  account: "アカウント・ログイン",
  registration: "申し込み・キャンセル",
  issue: "不具合の報告",
  other: "その他",
} as const;
const supportEmail = process.env.NEXTECH_SUPPORT_EMAIL?.trim();

function limitContactAttempt(replyEmail: string) {
  assertRateLimit("support-email:" + replyEmail, 5, 3_600_000);
  assertRateLimit("support-total", 150, 3_600_000);
}

export const supportContactRoutes = new Elysia()
  .post("/support/contacts", async ({ body, set }) => {
    const replyEmail = body.email.trim().toLowerCase();
    const subject = body.subject.trim();
    const message = body.message.trim();
    if (!subject || !message) throw new ApiError(400, "VALIDATION_ERROR", "件名とお問い合わせ内容を入力してください。");
    if (!supportEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "お問い合わせの受付を現在利用できません。");
    requireAccountMail();

    const { requestId, category } = body;
    // Commit the receipt before mail delivery so a retry sends the same number and idempotency key.
    const isNewContact = await sqlClient.begin(async (tx) => {
      const [created] = await tx`INSERT INTO support_contacts(id,category,reply_email,subject,message)
        VALUES (${requestId},${category},${replyEmail},${subject},${message}) ON CONFLICT (id) DO NOTHING RETURNING id`;
      if (created) limitContactAttempt(replyEmail);
      return Boolean(created);
    });

    const receiptNumber = await sqlClient.begin(async (tx) => {
      const [contact] = await tx`SELECT receipt_sequence,created_at,delivered_at FROM support_contacts
        WHERE id=${requestId} AND category=${category} AND reply_email=${replyEmail}
        AND subject=${subject} AND message=${message} FOR UPDATE`;
      if (!contact) throw new ApiError(409, "CONFLICT", "送信内容を確認してやり直してください。");

      const number = formatReceiptNumber("SUP", contact.receipt_sequence, contact.created_at);
      if (contact.delivered_at) return number;
      if (!isNewContact) limitContactAttempt(replyEmail);

      await sendAccountMail({
        to: supportEmail, replyTo: replyEmail, kind: "support-contact", idempotencyKey: requestId,
        subject: "NexTech お問い合わせ受付",
        text: ["受付番号 " + number, "種別: " + categories[category], "返信先: " + replyEmail, "件名: " + subject, "", message].join("\n"),
      });
      await tx`UPDATE support_contacts SET delivered_at=now() WHERE id=${requestId}`;
      return number;
    });
    set.status = 201;
    return { data: { id: requestId, replyEmail, receiptNumber } };
  }, {
    body: t.Object({
      requestId: t.String({ pattern: UUID_PATTERN }),
      category: t.Union([t.Literal("account"), t.Literal("registration"), t.Literal("issue"), t.Literal("other")]),
      email: t.String({ format: "email", maxLength: 254 }),
      subject: t.String({ minLength: 1, maxLength: 80 }),
      message: t.String({ minLength: 1, maxLength: 1000 }),
    }),
  });
