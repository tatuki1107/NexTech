import { generateEventNotifications } from "./notifications";

// Per-process overlap is skipped; the database unique key also covers multiple instances.
export function startNotificationScheduler(
  run = generateEventNotifications,
  intervalMs = 60_000,
) {
  let running = false;
  let stopped = false;
  const tick = async () => {
    if (running || stopped) return;
    running = true;
    try { await run(); }
    catch { console.error(JSON.stringify({ level: "error", event: "notification_scheduler_failed" })); }
    finally { running = false; }
  };
  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return () => { stopped = true; clearInterval(timer); };
}
