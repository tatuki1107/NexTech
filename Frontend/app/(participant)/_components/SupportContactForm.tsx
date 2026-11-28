
"use client";

import { FeedbackTextarea, FieldLabel } from "./FeedbackFormFields";
import FeedbackReceipt from "./FeedbackReceipt";
import { useFeedbackSubmission } from "../_lib/use-feedback-submission";
import styles from "./participant-feedback.module.css";

export default function SupportContactForm({ supportUrl }: { supportUrl?: string }) {
  const submission = useFeedbackSubmission<{ id: string; replyEmail: string }>("/support/contacts");
  if (submission.receipt) return (
    <FeedbackReceipt title={<>お問い合わせを<br />受け付けました</>}
      description={<>NexTech運営が内容を確認し、必要に応じて<br />入力いただいたメールアドレスに返信します。</>}
      id={"SUP-" + submission.receipt.id.toUpperCase()} detail={"返信先 " + submission.receipt.replyEmail}
      backHref="/help" backLabel="ヘルプに戻る" />
  );
  return (
    <section className={styles.surface}>
      <h1>お問い合わせ</h1>
      <p className={styles.lede}>NexTechの使い方や不具合について、NexTech運営へご連絡いただけます。</p>
      <form className={styles.form} method="post" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void submission.submit({
          category: String(fields.get("category")), email: String(fields.get("email")).trim(),
          subject: String(fields.get("subject")).trim(), message: String(fields.get("message")).trim(),
        });
      }}>
        <label className={styles.field}><FieldLabel>お問い合わせ種別</FieldLabel>
          <select className={styles.control} name="category" defaultValue="" required>
            <option value="" disabled>種別を選択してください</option>
            <option value="account">アカウント・ログイン</option>
            <option value="registration">申し込み・キャンセル</option>
            <option value="issue">不具合の報告</option>
            <option value="other">その他</option>
          </select>
        </label>
        <label className={styles.field}><FieldLabel>返信先メールアドレス</FieldLabel>
          <input className={styles.control} name="email" type="email" autoComplete="email" maxLength={254} placeholder="例：taro.yamada@example.com" required />
        </label>
        <label className={styles.field}><FieldLabel>件名</FieldLabel>
          <input className={styles.control} name="subject" maxLength={80} placeholder="例：申し込み状況が表示されない" required />
        </label>
        <FeedbackTextarea label="お問い合わせ内容" name="message" limit={1000} placeholder="画面名や発生日時など、状況を詳しく記入してください。" required />
        <p className={styles.info}>返信は入力したメールアドレスにお送りします。パスワードや認証コードは記入しないでください。</p>
        {submission.error && <p className={styles.error} role="alert">{submission.error}</p>}
        <button className={styles.primary} type="submit" disabled={submission.isSubmitting}>{submission.isSubmitting ? "送信中…" : "お問い合わせを送信する"}</button>
      </form>
      {supportUrl && <a className={styles.alternate} href={supportUrl}>外部のお問い合わせフォーム</a>}
    </section>
  );
}
