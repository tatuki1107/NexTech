"use client";

import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useState } from "react";

import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import SelectField from "../../_components/SelectField";
import { eventView, organizerPath, type ManagedEvent } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import EventRequestTable from "./EventRequestTable";
import SummaryCard from "./SummaryCard";

const STATUS_OPTIONS = [
  { value: "", label: "すべての状態" },
  { value: "published", label: "公開中" },
  { value: "draft", label: "下書き" },
  { value: "completed", label: "開催済み" },
  { value: "cancelled", label: "中止" },
];

const SORT_OPTIONS = [
  { value: "schedule", label: "開催日が近い順" },
  { value: "updated", label: "更新日が新しい順" },
  { value: "title", label: "イベント名順" },
];

const SEARCH_CLASS =
  "h-14 w-full rounded-xl border border-ol-neutral-primary bg-white pl-12 pr-4 text-base text-fg-neutral-primary placeholder:text-fg-neutral-secondary focus:outline-2 focus:outline-fg-brand-primary";

function startTime(event: ManagedEvent) {
  return event.startAt ? Date.parse(event.startAt) : null;
}

/** まだ終了していないか。終了日時がなければ開始日時で判定する */
function isUpcoming(event: ManagedEvent, now: number) {
  const end = event.endAt ? Date.parse(event.endAt) : startTime(event);
  return end !== null && end >= now;
}

/** これから開催するイベントを近い順、その後に終わったイベントを新しい順。日時未設定は最後 */
function compareBySchedule(
  first: ManagedEvent,
  second: ManagedEvent,
  now: number,
) {
  const firstStart = startTime(first);
  const secondStart = startTime(second);
  if (firstStart === null || secondStart === null) {
    if (firstStart === secondStart) return 0;
    return firstStart === null ? 1 : -1;
  }
  const isFirstUpcoming = isUpcoming(first, now);
  const isSecondUpcoming = isUpcoming(second, now);
  if (isFirstUpcoming !== isSecondUpcoming) return isFirstUpcoming ? -1 : 1;
  return isFirstUpcoming ? firstStart - secondStart : secondStart - firstStart;
}

export default function RequestsScreen() {
  const { organization } = useOrganizer();
  const { data, error, reload } = useResource<ManagedEvent[]>(
    organizerPath(organization.id) + "/events",
    true,
  );
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("schedule");

  // 画面を開いた時点の時刻で判定する(描き直しのたびに時刻が変わらないようにするため)
  const [now] = useState(() => Date.now());
  const query = keyword.trim().normalize("NFKC").toLocaleLowerCase("ja");
  const events = (data ?? [])
    .filter(
      (event) =>
        (!status || event.status === status) &&
        event.title.normalize("NFKC").toLocaleLowerCase("ja").includes(query),
    )
    .sort((first, second) => {
      if (sort === "title")
        return first.title.localeCompare(second.title, "ja");
      if (sort === "updated")
        return Date.parse(second.updatedAt) - Date.parse(first.updatedAt);
      return compareBySchedule(first, second, now);
    });

  return (
    <div className="space-y-8">
      <PageTitle
        title="申込管理"
        description="イベントごとの申込状況を管理します"
      />
      {!data ? (
        <ApiState error={error} retry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
            <SummaryCard
              label="開催予定のイベント"
              value={
                data.filter(
                  (event) =>
                    event.status === "published" && isUpcoming(event, now),
                ).length
              }
              note="公開中で、終了前のもの"
            />
            <SummaryCard
              label="参加者合計"
              value={data.reduce((sum, event) => sum + event.confirmedCount, 0)}
              note="全イベント"
            />
            <SummaryCard
              label="キャンセル待ち"
              value={data.reduce((sum, event) => sum + event.waitlistCount, 0)}
              note={`${data.filter((event) => event.waitlistCount > 0).length}イベント`}
            />
          </div>

          <section
            aria-labelledby="organizer-requests-heading"
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="organizer-requests-heading"
                className="text-xl font-bold text-fg-neutral-primary"
              >
                イベント別申込状況
              </h2>
              <p role="status" className="text-sm text-fg-neutral-primary">
                {events.length}件
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative min-w-60 flex-1">
                <SearchOutlined
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-neutral-secondary"
                />
                <input
                  type="search"
                  aria-label="イベント名で検索"
                  placeholder="イベント名で検索"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  className={SEARCH_CLASS}
                />
              </div>
              <SelectField
                aria-label="並び替え"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                wrapperClassName="w-52"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                aria-label="公開状態で絞り込み"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                wrapperClassName="w-44"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>
            </div>
            <EventRequestTable
              events={events.map((event) => ({
                ...eventView(event),
                capacity: event.capacity,
              }))}
            />
          </section>
        </>
      )}
    </div>
  );
}
