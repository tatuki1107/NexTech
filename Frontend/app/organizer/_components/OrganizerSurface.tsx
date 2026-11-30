"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import OrganizerProvider from "./OrganizerProvider";
import Sidebar from "./Sidebar";

export default function OrganizerSurface({ children, termsPublished }: { children: ReactNode; termsPublished: boolean }) {
  const pathname = usePathname();
  if (pathname === "/organizer/login" || pathname === "/organizer/invitation" ||
      pathname?.startsWith("/organizer/password-reset")) return children;
  const isNewEvent = pathname === "/organizer/event-management/new";
  return (
    <OrganizerProvider termsPublished={termsPublished}>
      <div className={`flex min-h-dvh flex-col text-fg-neutral-primary md:flex-row ${isNewEvent ? "bg-white" : "bg-bg-neutral-primary"}`}>
        <Sidebar />
        <main className={`min-w-0 flex-1 ${isNewEvent ? "px-4 pt-6 pb-10 md:p-10" : "px-4 py-8 md:px-9 md:py-8"}`}>{children}</main>
      </div>
    </OrganizerProvider>
  );
}
