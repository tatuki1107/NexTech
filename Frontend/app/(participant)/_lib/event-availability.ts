type EventSchedule = {
  startAt: string | null;
  endAt: string | null;
  effectiveStartAt?: string | null;
  applicationStartAt?: string | null;
  applicationDeadline?: string | null;
  isArchived?: boolean;
  status?: string;
};

export const eventAvailabilityLabels = {
  open: "受付中",
  upcoming: "受付開始前",
  closed: "受付終了",
  ended: "開催済み",
  cancelled: "中止",
};

export type EventAvailability = keyof typeof eventAvailabilityLabels;

export function getEventAvailability(event: EventSchedule, now: number): EventAvailability {
  if (event.status === "cancelled") return "cancelled";
  if (event.status === "completed") return "ended";
  if (event.status === "draft") return "closed";
  const startAt = event.effectiveStartAt === undefined ? event.startAt : event.effectiveStartAt;
  if (event.endAt && Date.parse(event.endAt) <= now) return "ended";
  if (
    event.isArchived ||
    (startAt && Date.parse(startAt) <= now) ||
    (event.applicationDeadline && Date.parse(event.applicationDeadline) < now)
  ) return "closed";
  if (event.applicationStartAt && Date.parse(event.applicationStartAt) > now) return "upcoming";
  return "open";
}

export function getEventListing<T extends EventSchedule>(events: T[], now: number, includeEnded: boolean) {
  return events
    .map((event) => ({ ...event, availability: getEventAvailability(event, now) }))
    .filter(({ availability }) => includeEnded || availability !== "ended");
}
