import { expect, test } from "bun:test";
import { mayAccessParticipationUrl, participationUrlAvailableAt } from "../src/services/participation-url";

const event = { format: "online", status: "published", visibility: "public", registrationStatus: "confirmed", onlineUrl: "https://example.test/room", startAt: "2035-01-02T10:00:00Z", endAt: "2035-01-02T12:00:00Z" };

test("URL window includes the exact 24h boundary and excludes the exact end", () => {
  expect(participationUrlAvailableAt(event)).toBe("2035-01-01T10:00:00.000Z");
  for (const [time, allowed] of [["2035-01-01T09:59:59.999Z", false], ["2035-01-01T10:00:00Z", true], ["2035-01-02T11:59:59.999Z", true], ["2035-01-02T12:00:00Z", false]] as const)
    expect(mayAccessParticipationUrl(event, new Date(time))).toBe(allowed);
});

test("only confirmed and checked-in attendees can receive a URL", () => {
  for (const status of ["pending", "waitlisted", "cancelled", "no_show", null])
    expect(mayAccessParticipationUrl({ ...event, registrationStatus: status }, new Date(event.startAt))).toBe(false);
  expect(mayAccessParticipationUrl({ ...event, registrationStatus: "checked_in" }, new Date(event.startAt))).toBe(true);
});

test("unpublished, private, offline and malformed events do not expose URLs", () => {
  for (const change of [{ status: "cancelled" }, { status: "completed" }, { status: "draft" }, { visibility: "private" }, { format: "offline" }, { onlineUrl: "javascript:alert(1)" }, { startAt: null }, { endAt: "invalid" }, { endAt: event.startAt }])
    expect(mayAccessParticipationUrl({ ...event, ...change }, new Date(event.startAt))).toBe(false);
});

test("multi-day events remain accessible until the actual end", () => {
  expect(mayAccessParticipationUrl({ ...event, endAt: "2035-01-05T12:00:00Z" }, new Date("2035-01-04T12:00:00Z"))).toBe(true);
});


test("database Date objects preserve milliseconds at release and expiration", () => {
  const precise = { ...event, startAt: new Date("2035-01-02T10:00:00.125Z"), endAt: new Date("2035-01-02T12:00:00.875Z") };
  expect(participationUrlAvailableAt(precise)).toBe("2035-01-01T10:00:00.125Z");
  expect(mayAccessParticipationUrl(precise, new Date("2035-01-01T10:00:00.124Z"))).toBe(false);
  expect(mayAccessParticipationUrl(precise, new Date("2035-01-02T12:00:00.874Z"))).toBe(true);
  expect(mayAccessParticipationUrl(precise, new Date("2035-01-02T12:00:00.875Z"))).toBe(false);
});
