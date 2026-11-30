import styles from "@/app/_components/alignment.module.css";
import type { OrganizerEvent } from "../_lib/event";

export default function EventSummary({ event }: { event: OrganizerEvent }) {
  return (
    <div className={styles.summary}>
      <strong>{event.title}</strong>
      <dl>
        <div><dt>開催日時</dt><dd>{event.schedule}</dd></div>
        <div><dt>開催形式</dt><dd>{event.venue}</dd></div>
        <div><dt>定員</dt><dd>{event.capacity ? `${event.capacity}名` : "未設定"}</dd></div>
      </dl>
    </div>
  );
}
