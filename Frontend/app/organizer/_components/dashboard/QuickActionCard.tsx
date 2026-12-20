import Link from "next/link";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import type { ReactNode } from "react";

type QuickActionCardProps = {
  title: string;
  description: string;
  href: string;
  icon: ReactNode;
};

export default function QuickActionCard({
  title,
  description,
  href,
  icon,
}: QuickActionCardProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-xl border border-ol-neutral-primary bg-white p-5 hover:bg-bg-neutral-primary focus-visible:outline-2 focus-visible:outline-fg-brand-primary"
    >
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-bg-accent-blue text-fg-brand-primary"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-fg-neutral-primary">
          {title}
        </span>
        <span className="mt-1 block text-xs text-fg-neutral-secondary">
          {description}
        </span>
      </span>
      <ChevronRightOutlined
        aria-hidden="true"
        className="shrink-0 text-fg-neutral-secondary"
      />
    </Link>
  );
}
