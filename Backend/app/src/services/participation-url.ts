export const PARTICIPATION_URL_WINDOW_MS = 24 * 60 * 60 * 1000;

type EventAccess = {
  format?: unknown;
  status?: unknown;
  visibility?: unknown;
  startAt?: unknown;
  endAt?: unknown;
  registrationStatus?: unknown;
  onlineUrl?: unknown;
};

const timestamp = (value: unknown) => value instanceof Date ? value.getTime() : new Date(String(value)).getTime();

export function participationUrlAvailableAt(event: EventAccess): string | null {
  if (!["online", "hybrid"].includes(String(event.format)) || !event.startAt || !event.endAt) return null;
  const start = timestamp(event.startAt);
  const end = timestamp(event.endAt);
  return Number.isFinite(start) && Number.isFinite(end) && end > start
    ? new Date(start - PARTICIPATION_URL_WINDOW_MS).toISOString() : null;
}

export function mayAccessParticipationUrl(event: EventAccess, now = new Date()): boolean {
  const availableAt = participationUrlAvailableAt(event);
  return event.status === "published" && event.visibility !== "private" &&
    ["confirmed", "checked_in"].includes(String(event.registrationStatus)) &&
    typeof event.onlineUrl === "string" && /^https?:\/\//i.test(event.onlineUrl.trim()) &&
    availableAt !== null && now.getTime() >= new Date(availableAt).getTime() &&
    now.getTime() < timestamp(event.endAt);
}

// Fixed aliases e (event), o (organizer), r (registration). $1 is the evaluation time.
// Used for both delivery and notification reads, so expired/cancelled notices never return a URL.
export const PARTICIPATION_URL_ELIGIBILITY_SQL = `
  e.status='published' AND e.visibility<>'private' AND o.status='active'
  AND e.format IN ('online','hybrid') AND r.status IN ('confirmed','checked_in')
  AND e.online_url ~* '^https?://' AND e.start_at < e.end_at
  AND e.start_at - interval '24 hours' <= $1::timestamptz AND e.end_at > $1::timestamptz`;
