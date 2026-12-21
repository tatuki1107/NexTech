import type { EventDetailData } from "./event-detail";

type Access = { state: "scheduled"; availableAt: string } | { state: "available"; url: string } |
  { state: "preparing" | "ended" };

export function getParticipationUrlDisplay(event: EventDetailData, now: number): Access | null {
  if (event.isArchived || event.status !== "published" || !["online", "hybrid"].includes(event.format ?? "") ||
      !["confirmed", "checked_in"].includes(event.registrationStatus ?? "")) return null;
  const start = event.startAt ? new Date(event.startAt).getTime() : NaN;
  const end = event.endAt ? new Date(event.endAt).getTime() : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  if (now >= end) return { state: "ended" };
  const availableAt = event.onlineUrlAvailableAt ?? new Date(start - 86_400_000).toISOString();
  if (now < new Date(availableAt).getTime()) return { state: "scheduled", availableAt };
  return event.onlineUrl && /^https?:\/\//i.test(event.onlineUrl)
    ? { state: "available", url: event.onlineUrl } : { state: "preparing" };
}

export function notificationParticipationUrl(notice: {
  isParticipationUrlNotice?: boolean; onlineUrl?: string | null; onlineUrlAvailableUntil?: string | null;
}, now: number): string | null {
  return notice.isParticipationUrlNotice && notice.onlineUrl && /^https?:\/\//i.test(notice.onlineUrl) &&
    notice.onlineUrlAvailableUntil && now < new Date(notice.onlineUrlAvailableUntil).getTime()
    ? notice.onlineUrl : null;
}
