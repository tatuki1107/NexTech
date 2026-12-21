import { expect, test } from "bun:test";
import { startNotificationScheduler } from "../src/services/notification-scheduler";

test("scheduler starts immediately, skips overlapping runs and stops cleanly", async () => {
  let calls = 0;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const stop = startNotificationScheduler(async () => {
    calls++;
    if (calls === 1) await gate;
    return { generated: 0, participationUrls: 0, reminders: 0 };
  }, 5);
  try {
    expect(calls).toBe(1);
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(calls).toBe(1);
    release();
    for (let attempt = 0; attempt < 100 && calls < 2; attempt++) await new Promise(resolve => setTimeout(resolve, 5));
    expect(calls).toBeGreaterThanOrEqual(2);
  } finally { release(); stop(); }
  const stoppedAt = calls;
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls).toBe(stoppedAt);
});
