import { EventCard } from "./EventCard";
import type { RegistrationEvent } from "../_lib/types";
import { formatEventDate } from "../_lib/event-detail";
import { getEventAvailability } from "../_lib/event-availability";
export function ParticipantEventCard({ event, now }: { event: RegistrationEvent; now: number }) {
  return (
    <EventCard
      eventId={event.id}
      hasImage={event.hasImage}
      title={event.title}
      date={formatEventDate(event.startAt, event.endAt)}
      format={event.format}
      venueName={event.venueName}
      category={event.category?.name ?? "カテゴリ未設定"}
      organizer={event.organizer.name}
      availability={getEventAvailability(event, now)}
      detailsUnavailable={Boolean(event.status && event.status !== "published" && !event.registrationStatus)}
      seatsLeft={event.capacity === null ? undefined : Math.max(0, event.capacity - event.confirmedCount)}
    />
  );
}
