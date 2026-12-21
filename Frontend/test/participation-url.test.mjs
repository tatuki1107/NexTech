import { expect, test } from "bun:test";
import { getParticipationUrlDisplay, notificationParticipationUrl } from "../app/(participant)/_lib/participation-url";

const start = Date.parse("2035-01-02T10:00Z"), end = Date.parse("2035-01-02T12:00Z");
const event = { status: "published", format: "online", registrationStatus: "confirmed", startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(), onlineUrlAvailableAt: new Date(start-86400000).toISOString(), onlineUrl: "https://example.test/room" };

test("confirmed attendees see a scheduled time before release, even with stale URL data", () => {
  expect(getParticipationUrlDisplay(event, start-86400001)).toEqual({ state: "scheduled", availableAt: event.onlineUrlAvailableAt });
});
test("URL opens at the exact release boundary and disappears at the exact end", () => {
  expect(getParticipationUrlDisplay(event, start-86400000)).toEqual({ state: "available", url: event.onlineUrl });
  expect(getParticipationUrlDisplay(event, end)).toEqual({ state: "ended" });
});
test("pending, waitlisted, cancelled and archived events do not render a URL section", () => {
  for (const status of ["pending", "waitlisted", "cancelled", null]) expect(getParticipationUrlDisplay({ ...event, registrationStatus: status }, start)).toBeNull();
  expect(getParticipationUrlDisplay({ ...event, isArchived: true }, start)).toBeNull();
  expect(getParticipationUrlDisplay({ ...event, status: "cancelled" }, start)).toBeNull();
});
test("a missing URL after release gives a preparation message instead of a dead link", () => {
  expect(getParticipationUrlDisplay({ ...event, onlineUrl: null }, start)).toEqual({ state: "preparing" });
});
test("notification URLs expire at the event end and reject unsafe or unclassified links", () => {
  const notice = { isParticipationUrlNotice: true, onlineUrl: event.onlineUrl, onlineUrlAvailableUntil: event.endAt };
  expect(notificationParticipationUrl(notice, end-1)).toBe(event.onlineUrl);
  expect(notificationParticipationUrl(notice, end)).toBeNull();
  expect(notificationParticipationUrl({ ...notice, onlineUrl: "javascript:alert(1)" }, start)).toBeNull();
  expect(notificationParticipationUrl({ ...notice, isParticipationUrlNotice: false }, start)).toBeNull();
});
