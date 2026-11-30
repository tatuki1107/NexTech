"use client";

import SystemState from "./_components/SystemState";
import "./globals.css";

export default function GlobalError({ unstable_retry }: { error: Error; unstable_retry: () => void }) {
  return (
    <html lang="ja"><body><SystemState status={500} fullscreen retry={unstable_retry} /></body></html>
  );
}
