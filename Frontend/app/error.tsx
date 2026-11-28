"use client";

import SystemState from "./_components/SystemState";

export default function ErrorPage({ unstable_retry }: { error: Error; unstable_retry: () => void }) {
  return <SystemState status={500} fullscreen retry={unstable_retry} />;
}
