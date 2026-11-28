import type { ReactNode } from "react";
import OrganizerSurface from "./_components/OrganizerSurface";

export const dynamic = "force-dynamic";

export default function OrganizerLayout({ children }: { children: ReactNode }) {
  return <OrganizerSurface termsPublished={!!(process.env.NEXTECH_ORGANIZER_TERMS_TEXT || process.env.NEXTECH_ORGANIZER_TERMS_URL)}>{children}</OrganizerSurface>;
}
