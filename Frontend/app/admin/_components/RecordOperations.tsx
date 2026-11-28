"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import { apiRequest, errorMessage } from "@/app/_lib/api";
import ConfirmDialog from "@/app/organizer/event-management/_components/ConfirmDialog";
import ui from "@/app/_components/alignment.module.css";
import { SECTIONS } from "../_lib/records";
import type { AdminRecord, RecordSection } from "../_lib/records";
import type { SuspensionReceipt } from "./SuspensionResult";
import styles from "../admin.module.css";

type Action = { label: string; status?: string };
const REVIEW: Action = { label: "確認済みを記録" };

export default function RecordOperations({ section, record, onChanged, onSuspended }: {
  section: RecordSection;
  record: AdminRecord;
  onChanged: (message: string) => void;
  onSuspended: (receipt: SuspensionReceipt) => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const isSuspension = section === "events" && action?.status === "draft";
  const statusAction = section === "events"
    ? record.status === "published" ? { label: "公開停止", status: "draft" }
      : record.status === "draft" ? { label: "公開・復帰", status: "published" } : null
    : section === "organizers"
      ? record.status === "active" ? { label: "主催者を停止", status: "suspended" }
        : { label: "主催者を復帰", status: "active" }
      : null;

  function choose(option: Action | null) {
    setReason("");
    setError("");
    setAction(option);
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!action || lock.current) return;
    const message = reason.trim();
    if (action.status && !message) {
      setError("状態を変更する理由を入力してください。");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (action.status) {
        const result = await apiRequest<{ moderation?: SuspensionReceipt }>(`/admin/${section}/${encodeURIComponent(record.id)}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: action.status, reason: message }),
        });
        if (isSuspension && result.moderation) {
          onSuspended(result.moderation);
          return;
        }
      } else {
        await apiRequest("/admin/reviews", {
          method: "POST",
          body: JSON.stringify({ targetType: SECTIONS[section].target, targetId: record.id, reason: message || undefined }),
        });
      }
      choose(null);
      onChanged(action.status ? `${action.label}を実行しました。` : "確認済みとして記録しました。");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHeading}><h2>運営操作</h2></div>
      <div className={styles.operationForm}>
        {!action || isSuspension ? (
          <div className={styles.rowActions}>
            {[REVIEW, ...(statusAction ? [statusAction] : [])].map((option) => (
              <button key={option.label} type="button" className={styles.button} onClick={() => choose(option)}>{option.label}</button>
            ))}
          </div>
        ) : (
          <form method="post" onSubmit={submit}>
            <p><strong>{record.title}</strong>：{action.label}</p>
            <label>理由（{action.status ? "必須" : "任意"}）
              <textarea name="reason" maxLength={1000} required={Boolean(action.status)} disabled={busy} rows={3}
                value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className={styles.rowActions}>
              <button type="submit" className={styles.primary} disabled={busy}>{busy ? "処理中…" : "実行する"}</button>
              <button type="button" className={styles.button} disabled={busy} onClick={() => choose(null)}>戻る</button>
            </div>
          </form>
        )}
      </div>
      <ConfirmDialog isOpen={isSuspension} title="イベントを公開停止しますか？"
        description="参加者から閲覧できなくなります。イベント情報と申込履歴は保持し、対応理由と実行者を記録します。"
        appearance={{ tone: "danger", icon: <WarningAmberOutlined aria-hidden="true" /> }}
        confirmLabel={busy ? "処理中…" : "公開停止を実行"} cancelLabel="キャンセル"
        isBusy={busy} isConfirmDisabled={!reason.trim()}
        onConfirm={() => void submit()} onCancel={() => choose(null)}>
        <div className={ui.summary}>
          <strong>{record.title}</strong>
          <dl>{record.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
        <label className={ui.fieldLabel}>対応理由（必須）
          <textarea name="reason" placeholder="例：掲載ガイドライン違反の疑い" rows={2} maxLength={1000}
            className={ui.fieldControl + " mt-2 block"} value={reason} disabled={busy}
            onChange={(event) => setReason(event.target.value)} />
        </label>
        {error && <p role="alert" className={ui.formError}>{error}</p>}
      </ConfirmDialog>
    </section>
  );
}
