import Link from "next/link";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import flow from "./participant-feedback.module.css";
import { BookmarkButton } from "@/app/(participant)/_components/BookmarkButton";
import { EventAction } from "@/app/(participant)/_components/EventAction";
import { EventImage } from "@/app/(participant)/_components/EventImage";
import { ParticipantShell } from "@/app/(participant)/_components/ParticipantShell";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import FmdGoodOutlinedIcon from "@mui/icons-material/FmdGoodOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import type { FocusEvent } from "react";
import { eventAvailabilityLabels, getEventAvailability } from "../_lib/event-availability";
import { useEventClock } from "../_lib/use-event-clock";

import {
  formatEventDate,
  formatDeadline,
  type EventDetailData,
} from "../_lib/event-detail";

function keepEventControlVisible({ target }: FocusEvent<HTMLElement>) {
  if (!(target instanceof HTMLElement) || !target.matches(":focus-visible")) return;

  const shell = target.closest(".user-app");
  const applyButton = shell?.querySelector(".event-apply-dock");
  const navigation = shell?.querySelector(".bottom-navigation");
  const visibleBottom = Math.min(
    window.innerHeight,
    applyButton?.getBoundingClientRect().top ?? window.innerHeight,
    navigation?.getBoundingClientRect().top ?? window.innerHeight,
  );
  // Native focus scrolling does not account for fixed controls covering the link.
  const distance = target.getBoundingClientRect().bottom + 8 - visibleBottom;
  if (distance > 0) window.scrollBy({ top: Math.ceil(distance), behavior: "instant" });
}

export function EventDetail({
  event,
  onChanged,
  notice,
}: {
  event: EventDetailData;
  onChanged: (message: string) => void;
  notice?: string;
}) {
  const now = useEventClock();
  const availability = getEventAvailability(event, now);
  const isOpen = availability === "open";
  const deadline = formatDeadline(event.applicationDeadline, now);
  const applicationRate = event.capacity ? Math.min(
    100,
    Math.round((event.applicationCount / event.capacity) * 100),
  ) : 0;
  const isLowSeats = event.seatsLeft <= 3;
  const isLowDeadline =
    deadline.remainingDays !== null && deadline.remainingDays <= 3;

  return (
    <ParticipantShell showBack feedbackLayout>
      <article className="event-detail reportable-event">
        <div className="detail-image-wrap">
          <EventImage eventId={event.id} hasImage={event.hasImage && !event.isArchived} detail />
        </div>
        <div className="detail-body">
          <span className="category-chip">{event.categoryName}</span>
          <h1>{event.title}</h1>
          <dl className="event-meta">
            <div>
              <dt>
                <EventOutlinedIcon />
                <span className="sr-only">日時</span>
              </dt>
              <dd>{formatEventDate(event.startAt, event.endAt, "long")}</dd>
            </div>
            <div>
              <dt>
                <FmdGoodOutlinedIcon />
                <span className="sr-only">会場</span>
              </dt>
              <dd>
                {event.format === "online"
                  ? "オンライン"
                  : (event.venueName ?? "会場未定")}
              </dd>
            </div>
            <div>
              <dt>
                <GroupOutlinedIcon />
                <span className="sr-only">定員</span>
              </dt>
              <dd><span aria-hidden="true">定員</span>{event.capacity === null ? "未定" : `${event.capacity}名`}</dd>
            </div>
          </dl>
          <section className="description-block">
            <h2>イベント内容</h2>
            <p>{event.description}</p>
          </section>
          {event.participationConditions && (
            <section className="description-block">
              <h2>参加条件</h2>
              <p>{event.participationConditions}</p>
            </section>
          )}
          {event.onlineUrl && /^https?:\/\//i.test(event.onlineUrl) && (
            <section className="description-block">
              <h2>オンライン参加</h2>
              <a
                className="event-online-link"
                href={event.onlineUrl}
                target="_blank"
                rel="noopener noreferrer"
                onFocus={keepEventControlVisible}
              >
                参加URLを開く
              </a>
            </section>
          )}
          {!event.isArchived && (
            <>
              <section className="description-block event-host"><h2>主催者</h2><p>{event.organizerName}</p></section>
              <section className={flow.reportEntry}>
                <Link href={`/events/${encodeURIComponent(event.id)}/report`} onFocus={keepEventControlVisible}>
                  <FlagOutlined aria-hidden="true" />このイベントを通報する
                </Link>
              </section>
            </>
          )}
          {(!event.isArchived || event.capacity !== null) && (
            <section className="event-tools" aria-label="申し込みと保存" onFocus={keepEventControlVisible}>
              {event.capacity !== null && (
                <section className="application-status" aria-labelledby="application-status-title">
                  <h2 id="application-status-title">申込状況</h2>
                  <p>
                    <strong>{event.applicationCount} / {event.capacity}名</strong> 申し込み{" "}
                    {isOpen && <span className={isLowSeats ? "is-low-availability" : ""}>（残り{event.seatsLeft}枠）</span>}
                  </p>
                  <div className="application-progress" role="progressbar" aria-labelledby="application-status-title"
                    aria-valuenow={applicationRate} aria-valuetext={`定員${event.capacity}名中${event.applicationCount}名が申し込み`}>
                    <span style={{ width: `${applicationRate}%` }} />
                  </div>
                  <p className="application-deadline">
                    <b>{eventAvailabilityLabels[availability]}</b>
                    {" ／ "}申込締切 <strong>{deadline.label}</strong>{" "}
                    {isOpen && deadline.remaining && (
                      <span className={isLowDeadline ? "is-low-availability" : ""}>{deadline.remaining}</span>
                    )}
                  </p>
                </section>
              )}
              {!event.isArchived && <BookmarkButton eventId={event.id} title={event.title} />}
            </section>
          )}
        </div>
      </article>
      <EventAction event={event} now={now} onChanged={onChanged} notice={notice} />
    </ParticipantShell>
  );
}
