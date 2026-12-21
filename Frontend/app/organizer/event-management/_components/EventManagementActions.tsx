"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import { useRef, useState } from "react";
import { changeStatus, errorMessage, type ManagedEvent } from "../../_lib/api";
import type { OrganizerEvent } from "../_lib/event";
import { CARD_BUTTON } from "../_lib/card-button";
import ConfirmDialog from "./ConfirmDialog";
import EventSummary from "./EventSummary";
import styles from "@/app/_components/alignment.module.css";

const messages = {
  published: {
    title: "イベントを公開しますか？",
    action: "公開する",
    description:
      "公開後、参加者がイベントを検索・申し込みできるようになります。",
  },
  cancelled: {
    title: "イベントを中止しますか？",
    action: "イベントを中止",
    description:
      "開催中止は元に戻せません。新しい申し込みは停止され、申込者に通知されます。申込履歴と操作履歴は保持されます。",
  },
  draft: {
    title: "公開を停止しますか？",
    action: "公開を停止",
    description: "参加者からイベントを閲覧できなくなります。",
  },
  completed: {
    title: "開催完了にしますか？",
    action: "開催完了にする",
    description: "イベントの状態を開催完了に変更します。",
  },
};

type EventManagementActionsProps = {
  event: OrganizerEvent;
  onChanged: () => void;
  canEdit?: boolean;
  // 一覧はよく使う操作だけ、詳細は状態を変える操作を出す(押し間違いを減らすため)
  variant: "list" | "detail" | "cancel";
};

export default function EventManagementActions({
  event,
  onChanged,
  canEdit = true,
  variant,
}: EventManagementActionsProps) {
  const router = useRouter();
  const [target, setTarget] = useState<ManagedEvent["status"] | null>(null);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const message = target && messages[target];

  const isPublished = event.status === "published" || event.status === "full";
  // 開催済み・中止のイベントは、編集や状態変更の対象にしない
  const canChange = canEdit && (event.status === "draft" || isPublished);

  function open(status: ManagedEvent["status"]) {
    setIsAcknowledged(false);
    setError("");
    setTarget(status);
  }

  async function confirm() {
    if (!target || lock.current || (target === "cancelled" && !isAcknowledged))
      return;
    lock.current = true;
    setIsBusy(true);
    setError("");
    try {
      await changeStatus(event.id, target);
      setTarget(null);
      if (target === "published" || target === "cancelled")
        router.push(
          `/organizer/event-management/${event.id}/result?status=${target}`,
        );
      else onChanged();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {variant === "list" ? (
        <div className="flex flex-wrap justify-end gap-3">
          <Link
            href={`/organizer/event-management/${event.id}`}
            className={CARD_BUTTON.brand}
          >
            詳細
          </Link>
          {canChange && (
            <Link
              href={`/organizer/event-management/${event.id}/edit`}
              className={CARD_BUTTON.neutral}
            >
              編集
            </Link>
          )}
          {canChange && event.status === "draft" && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => open("published")}
              className={CARD_BUTTON.success}
            >
              公開
            </button>
          )}
        </div>
      ) : variant === "cancel" ? (
        canChange && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => open("cancelled")}
            className={CARD_BUTTON.danger}
          >
            開催中止
          </button>
        )
      ) : (
        canChange && (
          <div className="flex flex-wrap gap-3">
            {event.status === "draft" && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => open("published")}
                className={CARD_BUTTON.success}
              >
                公開
              </button>
            )}
            {isPublished && (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => open("draft")}
                  className={CARD_BUTTON.neutral}
                >
                  公開停止
                </button>
                {/* 自動で開催完了にする処理ができるまでの暫定のボタン */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => open("completed")}
                  className={CARD_BUTTON.neutral}
                >
                  開催完了
                </button>
              </>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => open("cancelled")}
              className={CARD_BUTTON.danger}
            >
              開催中止
            </button>
          </div>
        )
      )}
      <ConfirmDialog
        isOpen={!!message}
        title={message?.title ?? ""}
        description={message?.description ?? ""}
        appearance={
          target === "published" || target === "completed"
            ? {
                tone: "brand",
                icon: <CalendarTodayOutlined aria-hidden="true" />,
              }
            : {
                tone: "danger",
                icon: <WarningAmberOutlined aria-hidden="true" />,
              }
        }
        confirmLabel={isBusy ? "処理中…" : (message?.action ?? "")}
        cancelLabel="キャンセル"
        onConfirm={() => void confirm()}
        onCancel={() => setTarget(null)}
        isBusy={isBusy}
        isConfirmDisabled={target === "cancelled" && !isAcknowledged}
      >
        <EventSummary event={event} />
        {target === "cancelled" && (
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={isAcknowledged}
              disabled={isBusy}
              onChange={(event) => setIsAcknowledged(event.target.checked)}
            />
            申込者への案内内容を確認しました
          </label>
        )}
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
