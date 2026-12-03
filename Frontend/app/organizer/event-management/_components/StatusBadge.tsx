import type { EventStatus } from "../_lib/event";

type StatusBadgeProps = {
  status: EventStatus;
};

const STATUS_STYLES: Record<EventStatus, { label: string; className: string }> =
  {
    published: {
      label: "公開中",
      className: "bg-bg-accent-green text-fg-accent-green",
    },
    full: {
      label: "満席",
      className: "bg-bg-accent-yellow text-fg-accent-yellow",
    },
    draft: {
      label: "下書き",
      className: "bg-bg-accent-yellow text-fg-accent-yellow",
    },
    ended: {
      label: "開催済み",
      className: "bg-ol-neutral-primary text-fg-neutral-secondary",
    },
    cancelled: {
      label: "中止",
      className: "bg-bg-accent-yellow text-fg-warning-primary",
    },
  };

export default function StatusBadge({ status }: StatusBadgeProps) {
  const { label, className } = STATUS_STYLES[status];

  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${className}`}
    >
      {label}
    </span>
  );
}
