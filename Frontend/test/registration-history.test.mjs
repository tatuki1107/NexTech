import { expect, test } from "bun:test";
import { mergeRegistrationHistory, parseRegistrationView } from "../app/(participant)/_lib/registration-history";

test("history includes future cancellations and does not repeat past cancellations", () => {
  const attended = { id: "attended", status: "checked_in", event: { startAt: "2026-10-03" } };
  const cancelledPast = { id: "old", status: "cancelled", event: { startAt: "2026-09-01" } };
  const cancelledFuture = { id: "future", status: "cancelled", effectiveStartAt: "2026-12-01", event: { startAt: null } };
  const unscheduled = { id: "unscheduled", status: "cancelled", event: { startAt: null } };
  expect(mergeRegistrationHistory(
    [attended, cancelledPast],
    [cancelledFuture, cancelledPast, unscheduled],
  )).toEqual([cancelledFuture, attended, cancelledPast, unscheduled]);
});

test("result links select a supported registration view and malformed queries fall back to upcoming", () => {
  expect(parseRegistrationView("waitlisted")).toBe("waitlisted");
  expect(parseRegistrationView("past")).toBe("past");
  for (const value of [undefined, "upcoming", "cancelled", "unknown", ["past", "waitlisted"]])
    expect(parseRegistrationView(value)).toBe("upcoming");
});
