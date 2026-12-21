import { expect, test } from "bun:test";
import {
  DEFAULT_EVENT_FILTERS,
  readEventSearchQuery,
  updateEventSearchQuery,
} from "../app/(participant)/_lib/event-search-query";

const filters = { ...DEFAULT_EVENT_FILTERS, keyword: "workshop", date: "2026-11-09", tags: ["Docker", "Bun"], format: "hybrid" };
const initial = new URLSearchParams({
  keyword: filters.keyword,
  date: filters.date,
  format: filters.format,
  tags: filters.tags.join(","),
  source: "test",
});

function reload(changes) {
  const next = updateEventSearchQuery(initial, changes);
  return { params: next, filters: readEventSearchQuery(new URLSearchParams(next.toString())) };
}

test("removing a URL-backed tag persists on reload and leaves the other tag and filters", () => {
  expect(reload({ tags: ["Bun"] }).filters).toEqual({ ...filters, tags: ["Bun"] });
  const removedLast = reload({ tags: [] });
  expect(removedLast.params.has("tags")).toBe(false);
  expect(removedLast.filters).toEqual({ ...filters, tags: [] });
});

test("removing keyword, date or format persists independently on reload", () => {
  for (const key of ["keyword", "date", "format"]) {
    const change = { [key]: DEFAULT_EVENT_FILTERS[key] };
    const result = reload(change);
    expect(result.params.has(key)).toBe(false);
    expect(result.filters).toEqual({ ...filters, ...change });
  }
});

test("clearing all filters persists on reload without removing unrelated parameters", () => {
  const result = reload(DEFAULT_EVENT_FILTERS);
  expect(result.params.toString()).toBe("source=test");
  expect(result.filters).toEqual(DEFAULT_EVENT_FILTERS);
});

test("applying a replacement updates existing URL filters without adding in-page-only filters", () => {
  const result = updateEventSearchQuery(new URLSearchParams("tags=Docker"), {
    tags: ["Bun"],
    keyword: "workshop",
  });
  expect(result.toString()).toBe("tags=Bun");
});

test("a date range survives reload and clears independently of other filters", () => {
  const next = reload({ date: "すべて", dateFrom: "2026-11-08", dateTo: "" });
  expect(next.params.has("date")).toBe(false);
  expect(next.filters.dateFrom).toBe("2026-11-08");
  expect(next.filters.dateTo).toBe("");
  const cleared = updateEventSearchQuery(next.params, { dateFrom: "", dateTo: "" });
  expect(cleared.has("from")).toBe(false);
  expect(cleared.get("keyword")).toBe("workshop");
  expect(readEventSearchQuery(new URLSearchParams("from=2026-02-30")).dateFrom).toBe("");
});

test("linked search persists all filters and preserves unrelated query parameters", () => {
  const params = updateEventSearchQuery(new URLSearchParams("filters=open&source=interests"), filters, { persistAll: true });
  expect(readEventSearchQuery(params)).toEqual({ ...DEFAULT_EVENT_FILTERS, ...filters });
  expect(params.get("source")).toBe("interests");
  expect(params.get("filters")).toBe("open");
});

test("linked search switches from exact date to date range and can clear every filter", () => {
  const exact = updateEventSearchQuery(new URLSearchParams(), filters, { persistAll: true });
  const range = updateEventSearchQuery(exact, { date: "すべて", dateFrom: "2027-01-01", dateTo: "2027-01-31" }, { persistAll: true });
  expect(range.has("date")).toBe(false);
  expect(readEventSearchQuery(range)).toEqual({ ...DEFAULT_EVENT_FILTERS, ...filters, date: "すべて", dateFrom: "2027-01-01", dateTo: "2027-01-31" });
  expect(updateEventSearchQuery(range, DEFAULT_EVENT_FILTERS, { persistAll: true }).toString()).toBe("");
});
