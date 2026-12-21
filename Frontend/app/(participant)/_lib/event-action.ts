import type { EventDetailData } from "./event-detail";
import { getEventAvailability } from "./event-availability";

type EventActionPolicy = {
  kind: "apply" | "cancel" | "history";
  disabledReason?: string;
};

export function getEventActionPolicy(
  event: EventDetailData,
  now: number,
): EventActionPolicy {
  if (event.status === "completed") return { kind: "history" };
  const registered = Boolean(
    event.registrationStatus && event.registrationStatus !== "cancelled",
  );
  const startAt = event.effectiveStartAt === undefined ? event.startAt : event.effectiveStartAt;
  const started = startAt !== null && new Date(startAt).getTime() <= now;
  const cancellableStatus = ["pending", "confirmed", "waitlisted"].includes(
    event.registrationStatus ?? "",
  );
  // A missing public detail also means paused/moderated, not just finished.
  // The authenticated registration still permits cancellation before the start.
  if (event.isArchived && (!registered || started || startAt === null || !cancellableStatus))
    return { kind: "history" };
  if (registered)
    return {
      kind: "cancel",
      disabledReason: started
        ? "開催後はキャンセルできません"
        : !cancellableStatus
          ? "この申込はキャンセルできません"
          : undefined,
    };
  const availability = getEventAvailability(event, now);
  if (availability === "closed" || availability === "ended" || availability === "cancelled")
    return { kind: "apply", disabledReason: "申込受付は終了しました" };
  if (availability === "upcoming")
    return { kind: "apply", disabledReason: "申込受付開始前です" };
  if (event.seatsLeft === 0 && !event.waitlistEnabled)
    return { kind: "apply", disabledReason: "満席です" };
  return { kind: "apply" };
}
