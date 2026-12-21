import { expect, test } from "bun:test";
import { formatEventVenue } from "../app/(participant)/_lib/event-detail";

test("detail and confirmation show both parts of a hybrid venue", () => {
  expect(formatEventVenue("NexTech Hall", "hybrid")).toBe("NexTech Hall / オンライン");
  expect(formatEventVenue(null, "hybrid")).toBe("会場未定 / オンライン");
});

test("online details do not present a stale physical venue and missing venues stay explicit", () => {
  expect(formatEventVenue("Old hall", "online")).toBe("オンライン");
  expect(formatEventVenue("   ", "offline")).toBe("会場未定");
  expect(formatEventVenue(null, null)).toBe("会場未定");
});
