import type { FocusEventHandler } from "react";
import type { EventDetailData } from "../_lib/event-detail";
import { getParticipationUrlDisplay } from "../_lib/participation-url";

export function EventOnlineAccess({ event, now, onFocus }: {
  event: EventDetailData; now: number; onFocus: FocusEventHandler<HTMLAnchorElement>;
}) {
  const access = getParticipationUrlDisplay(event, now);
  if (!access) return null;
  return (
    <section className="description-block">
      <h2>オンライン参加</h2>
      {access.state === "available" ? (
        <a className="detail-button event-online-link" href={access.url} target="_blank" rel="noopener noreferrer" onFocus={onFocus}>オンラインで参加する</a>
      ) : <p role="status">{access.state === "scheduled"
        ? `参加URLは${new Date(access.availableAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}（日本時間）に公開します。開催通知が有効な場合は通知でもご案内します。`
        : access.state === "ended" ? "開催は終了しました。" : "参加URLを準備しています。時間をおいて再読み込みしてください。"}</p>}
    </section>
  );
}
