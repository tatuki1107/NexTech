"use client";
import { useEffect, useState } from "react";
import { apiRequest, errorMessage } from "../_lib/api";
import { useApiData } from "../_lib/use-api-data";
import type { Notification } from "../_lib/types";
import { ApiState } from "./ApiState";
import { useParticipant } from "./ParticipantProvider";
import { useEventClock } from "../_lib/use-event-clock";
import { notificationParticipationUrl } from "../_lib/participation-url";
import { useScheduledRefresh } from "../_lib/use-scheduled-refresh";
import ParticipantStatus from "./ParticipantStatus";

export function NotificationList() {
  const { data, error, loading, reload } = useApiData<Notification[]>(
    "/me/notifications",
    true,
  );
  const session = useParticipant();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const now = useEventClock();
  useScheduledRefresh(data?.map((notice) => notice.onlineUrlAvailableUntil) ?? [], reload);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") reload(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [reload]);
  async function mark(notification?: Notification, navigate = true) {
    setBusy(true);
    setActionError("");
    try {
      await apiRequest(
        notification
          ? `/me/notifications/${notification.id}/read`
          : "/me/notifications/read-all",
        { method: "PUT" },
      );
      await session.reload();
      reload();
      if (navigate && notification?.eventId)
        window.location.assign(`/events/${notification.eventId}`);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="notifications-page">
      <div className="page-heading compact-heading">
        <h1>通知</h1>
        <p>新着情報とイベントからのお知らせ</p>
      </div>
      <ApiState loading={loading} error={error} retry={reload} />
      {actionError && <p role="alert">{actionError}</p>}
      <div className="notification-list">
        {data?.map((notification) => {
          const url = notificationParticipationUrl(notification, now);
          return <article className="notification-entry" key={notification.id}>
          <button
            type="button"
            className="notification-card"
            disabled={busy}
            onClick={() => void mark(notification)}
          >
            {!notification.readAt && (
              <span className="notification-bullet" aria-label="未読" />
            )}
            <span>
              <strong>{notification.title}</strong>
              <p>{notification.message}</p>
              <time dateTime={notification.createdAt}>
                {new Date(notification.createdAt).toLocaleString("ja-JP", {
                  timeZone: "Asia/Tokyo",
                })}
              </time>
            </span>
          </button>
          {notification.isParticipationUrlNotice && <div className="notification-participation">
            {url ? <a href={url} className="detail-button" target="_blank" rel="noopener noreferrer"
              onClick={() => void mark(notification, false)}>オンラインで参加する</a>
              : <p>この参加URLは現在公開されていません。イベント詳細をご確認ください。</p>}
          </div>}
          </article>;
        })}
      </div>
      {data?.length === 0 && <ParticipantStatus kind="mail" detail="申込状況や開催前のお知らせが届きます。" />}
      {!!data?.length && <button
        type="button"
        className="mark-all-read"
        disabled={busy || !data?.some((notification) => !notification.readAt)}
        onClick={() => void mark()}
      >
        すべて既読にする
      </button>}
    </section>
  );
}
