"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import OrganizerProvider from "./OrganizerProvider";
import Sidebar from "./Sidebar";

export default function OrganizerSurface({
  children,
  termsPublished,
}: {
  children: ReactNode;
  termsPublished: boolean;
}) {
  const pathname = usePathname();
  if (
    pathname === "/organizer/login" ||
    pathname === "/organizer/invitation" ||
    pathname?.startsWith("/organizer/password-reset")
  )
    return children;

  return (
    <OrganizerProvider termsPublished={termsPublished}>
      <div className="flex min-h-dvh flex-col bg-white text-fg-neutral-primary md:flex-row">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-12">
          {children}
        </main>
      </div>
    </OrganizerProvider>
  );
}
