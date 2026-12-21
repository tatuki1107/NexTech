export type EventDetailData = {
  status?: string;
  id: string;
  title: string;
  hasImage?: boolean;
  description: string;
  format: string | null;
  venueName: string | null;
  startAt: string | null;
  effectiveStartAt?: string | null;
  endAt: string | null;
  applicationDeadline: string | null;
  capacity: number | null;
  categoryName: string;
  tags?: Array<{ id: string; name: string }>;
  organizerName: string;
  applicationCount: number;
  seatsLeft: number;
  registrationStatus?: string | null;
  onlineUrl?: string | null;
  onlineUrlAvailableAt?: string | null;
  participationConditions?: string | null;
  applicationStartAt?: string | null;
  waitlistEnabled?: boolean;
  isArchived?: boolean;
};

const eventDay = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric",
});

function formatEventDay(value: Date) {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short",
  }).formatToParts(value);
  const month = parts.find(({ type }) => type === "month")?.value;
  const day = parts.find(({ type }) => type === "day")?.value;
  const weekday = parts.find(({ type }) => type === "weekday")?.value;
  return `${month}月${day}日（${weekday}）`;
}

export function formatEventDate(startAt: string | null, endAt: string | null, style: "short" | "long" = "short") {
  if (!startAt || !endAt) return "日時未定";
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    return "日時未定";
  const date = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).format(start);
  const time = (value: Date) =>
    value.toLocaleTimeString("ja-JP", {
      timeZone: "Asia/Tokyo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  if (style === "long") {
    const finish = eventDay.format(start) === eventDay.format(end)
      ? time(end)
      : `${formatEventDay(end)} ${time(end)}`;
    return `${formatEventDay(start)} ${time(start)}〜${finish}`;
  }
  return `${date} ${time(start)} - ${time(end)}`;
}

export function formatDeadline(deadline: string | null, now: number) {
  if (!deadline)
    return { label: "設定なし", remaining: "", remainingDays: null };
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime()))
    return { label: "設定なし", remaining: "", remainingDays: null };
  const remainingDays = date.getTime() < now ? null
    : Math.max(1, Math.ceil((date.getTime() - now) / (1000 * 60 * 60 * 24)));
  const dateLabel = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).format(date);
  const timeLabel = date.toLocaleTimeString("ja-JP", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return {
    label: `${dateLabel} ${timeLabel}`,
    remaining: remainingDays === null ? "" : `（残り${remainingDays}日）`,
    remainingDays,
  };
}

export function formatEventVenue(venueName: string | null, format: string | null) {
  if (format === "online") return "オンライン";
  const venue = venueName?.trim() || "会場未定";
  return format === "hybrid" ? `${venue} / オンライン` : venue;
}
