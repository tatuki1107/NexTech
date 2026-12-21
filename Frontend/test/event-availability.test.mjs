import { test } from "node:test";
import assert from "node:assert/strict";
import { getEventAvailability, getEventListing } from "../app/(participant)/_lib/event-availability.ts";
import { formatDeadline } from "../app/(participant)/_lib/event-detail.ts";
import { getEventActionPolicy } from "../app/(participant)/_lib/event-action.ts";

const event = {
  id: "future",
  applicationStartAt: "2026-12-10T09:00:00+09:00",
  applicationDeadline: "2026-12-14T18:00:00+09:00",
  startAt: "2026-12-15T10:00:00+09:00",
  endAt: "2026-12-15T12:00:00+09:00",
  seatsLeft: 24,
};
const deadline = Date.parse(event.applicationDeadline);
const startAt = Date.parse(event.startAt);
const endAt = Date.parse(event.endAt);

test("listing and detail share the acceptance status at each time boundary", () => {
  assert.equal(getEventAvailability(event, Date.parse(event.applicationStartAt) - 1), "upcoming");
  assert.equal(getEventAvailability(event, Date.parse(event.applicationStartAt)), "open");
  assert.equal(getEventAvailability(event, deadline), "open");
  assert.equal(getEventActionPolicy(event, deadline).disabledReason, undefined);
  assert.equal(getEventAvailability(event, deadline + 1), "closed");
  assert.equal(getEventActionPolicy(event, deadline + 1).disabledReason, "申込受付は終了しました");
  assert.equal(getEventAvailability({ ...event, applicationDeadline: null }, startAt), "closed");
  assert.equal(getEventAvailability(event, endAt - 1), "closed");
  assert.equal(getEventAvailability(event, endAt), "ended");
});

test("an ended event is excluded from recommendations but discoverable in search", () => {
  const past = { ...event, id: "past", startAt: "2026-11-22T10:00:00+09:00", endAt: "2026-11-22T12:00:00+09:00" };
  assert.deepEqual(getEventListing([past, event], deadline, false).map(({ id }) => id), ["future"]);
  assert.deepEqual(getEventListing([past, event], deadline, true).map(({ availability }) => availability), ["ended", "open"]);
});

test("the deadline date remains visible without a zero-days countdown after it expires", () => {
  assert.match(formatDeadline(event.applicationDeadline, deadline + 1).label, /12\/14/);
  assert.equal(formatDeadline(event.applicationDeadline, deadline + 1).remaining, "");
  assert.equal(formatDeadline(event.applicationDeadline, deadline).remaining, "（残り1日）");
  assert.equal(formatDeadline(null, deadline).remaining, "");
});


test("explicit event states override future schedule labels", () => {
  assert.equal(getEventAvailability({ ...event, status: "cancelled" }, deadline), "cancelled");
  assert.equal(getEventAvailability({ ...event, status: "completed" }, deadline), "ended");
  assert.equal(getEventAvailability({ ...event, status: "draft" }, deadline), "closed");
});

test("completed history cannot offer cancellation before the scheduled start", () => {
  assert.equal(getEventActionPolicy({ ...event, status: "completed", registrationStatus: "confirmed", isArchived: true }, deadline).kind, "history");
  assert.equal(getEventActionPolicy({ ...event, status: "cancelled", registrationStatus: "confirmed", isArchived: true }, deadline).kind, "cancel");
});
