"use client";

import Link from "next/link";

import {
  eventView,
  type ManagedEvent,
  type Registration,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import EventCard from "../../event-management/_components/EventCard";
import { CARD_BUTTON } from "../../event-management/_lib/card-button";
import { calculateRate } from "../../event-management/_lib/event";
import { countRegistrations } from "../_lib/registration-count";

type AcceptanceEventCardProps = {
  event: ManagedEvent;
};

export default function AcceptanceEventCard({
  event,
}: AcceptanceEventCardProps) {
  const { data, error } = useResource<Registration[]>(
    `/events/${event.id}/registrations`,
    true,
  );
  const counts = data ? countRegistrations(data) : null;

  const summary = counts
    ? `受付 ${counts.checkedIn} / 申込 ${counts.applied}　未受付 ${counts.notCheckedIn}`
    : error
      ? "受付状況を取得できませんでした"
      : "受付状況を読み込み中…";

  return (
    <EventCard
      event={eventView(event)}
      summary={summary}
      rate={counts ? calculateRate(counts.checkedIn, counts.applied) : 0}
      rateLabel="受付率"
      actions={
        <Link
          href={`/organizer/acceptance/${event.id}`}
          className={CARD_BUTTON.brand}
        >
          受付を開く
        </Link>
      }
    />
  );
}
