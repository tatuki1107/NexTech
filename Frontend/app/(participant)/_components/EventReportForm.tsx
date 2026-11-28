
"use client";

import Link from "next/link";
import { ApiState } from "./ApiState";
import { FeedbackTextarea, FieldLabel } from "./FeedbackFormFields";
import FeedbackReceipt from "./FeedbackReceipt";
import { useApiData } from "../_lib/use-api-data";
import { useFeedbackSubmission } from "../_lib/use-feedback-submission";
import type { ParticipantEvent } from "../_lib/types";
import styles from "./participant-feedback.module.css";

export default function EventReportForm({ eventId }: { eventId: string }) {
  const eventPath = "/events/" + encodeURIComponent(eventId);
  const event = useApiData<{ data: ParticipantEvent }>(eventPath);
  const submission = useFeedbackSubmission<{ id: string }>(eventPath + "/reports");
  if (!event.data) return (
    <section className={styles.surface}>
      <h1>イベントを通報する</h1>
      <ApiState loading={event.loading} error={event.error} retry={event.reload} />
      <Link href={eventPath}>イベント詳細に戻る</Link>
    </section>
  );
  const target = event.data.data;
  if (submission.receipt) return (
    <FeedbackReceipt title="通報を受け付けました" description={<>通報内容をNexTech運営が確認します。<br />ご協力ありがとうございます。</>}
      id={"RPT-" + submission.receipt.id.toUpperCase()} detail={target.title} backHref={eventPath} backLabel="イベント詳細に戻る" />
  );
  return (
    <section className={styles.surface}>
      <h1>イベントを通報する</h1>
      <p className={styles.lede}>掲載内容やイベントに問題がある場合は、NexTech運営へお知らせください。</p>
      <div className={styles.target}><strong>{target.title}</strong><p>主催者 {target.organizer.name}</p></div>
      <form className={styles.form} method="post" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void submission.submit({ reason: String(fields.get("reason")), details: String(fields.get("details")).trim() });
      }}>
        <label className={styles.field}><FieldLabel>通報理由</FieldLabel>
          <select className={styles.control} name="reason" defaultValue="" required>
            <option value="" disabled>理由を選択してください</option>
            <option value="misleading">イベント情報が実際と異なる</option>
            <option value="inappropriate">不適切な内容・勧誘</option>
            <option value="safety">安全上の懸念</option>
            <option value="other">その他</option>
          </select>
        </label>
        <FeedbackTextarea label="詳細" name="details" limit={500} placeholder="いつ、どこで、どのような問題があったかを記入してください。" />
        <p className={styles.info}>通報内容はNexTech運営が確認します。通報者の情報は主催者に共有されません。</p>
        {submission.error && <p className={styles.error} role="alert">{submission.error}</p>}
        <button className={styles.primary} type="submit" disabled={submission.isSubmitting}>{submission.isSubmitting ? "送信中…" : "通報を送信する"}</button>
      </form>
    </section>
  );
}
