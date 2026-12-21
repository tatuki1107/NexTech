"use client";

import Link from "next/link";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useRef, useState } from "react";


import { ApiState, PageTitle } from "../../_components/ApiState";

import { useEventClock } from "@/app/(participant)/_lib/use-event-clock";
import { useOrganizer } from "../../_components/OrganizerProvider";
import SelectField from "../../_components/SelectField";
import {
  downloadCsv,
  errorMessage,
  formatDate,
  getAll,
  managedEventPath,
  registrationLabels,
  type ManagedEvent,
  type Registration,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import SummaryCard from "./SummaryCard";

import BackLink from "../../_components/BackLink";

const SORT_OPTIONS = [
  { value: "applied", label: "申込日時順" },
  { value: "name", label: "表示名順" },
];

// 参加枠を使う状態。Backendの集計の定義に合わせる
const OCCUPYING_STATUSES: Registration["status"][] = [
  "pending",
  "confirmed",
  "checked_in",
  "no_show",
];

const STATUS_COLORS: Record<Registration["status"], string> = {
  pending: "text-fg-neutral-primary",
  confirmed: "text-fg-accent-green",
  checked_in: "text-fg-accent-green",
  waitlisted: "text-fg-brand-primary",
  cancelled: "text-fg-neutral-secondary",
  no_show: "text-fg-neutral-secondary",
};

const CONTROL_CLASS =
  "h-14 rounded-xl border border-ol-neutral-primary bg-white text-base text-fg-neutral-primary placeholder:text-fg-neutral-secondary focus:outline-2 focus:outline-fg-brand-primary";
const CELL = "px-6 py-4";

export default function RegistrationsScreen({ eventId }: { eventId: string }) {
  const { organization } = useOrganizer();
import ConfirmDialog from "../../event-management/_components/ConfirmDialog";
export default function RegistrationsScreen({
  eventId,
  acceptance = false,
}: {
  eventId: string;
  acceptance?: boolean;
}) {
  const { organization, canEditEvents } = useOrganizer();
  const now = useEventClock();
  const event = useResource<ManagedEvent>(
    managedEventPath(organization.id, eventId),
  );
  const registrations = useResource<Registration[]>(
    `/events/${eventId}/registrations`,
    true,
  );
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("applied");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const exportLock = useRef(false);

  function filterRows(data: Registration[]) {
    const search = keyword.trim().toLocaleLowerCase();
    return data
      .filter(
        (row) =>
          (!status || row.status === status) &&
          [
            row.user.displayName,
            row.user.fullName,
            row.user.email,
            row.id,
          ].some((value) => value?.toLocaleLowerCase().includes(search)),
      )
      .sort((first, second) =>
        sort === "name"
          ? first.user.displayName.localeCompare(second.user.displayName, "ja")
          : first.appliedAt.localeCompare(second.appliedAt),
      );
  }

  async function exportCsv() {
    if (exportLock.current) return;
    exportLock.current = true;
    setIsExporting(true);
    setExportError("");
    try {
      const refreshed = await getAll<Registration>(
        `/events/${eventId}/registrations`,
      );
      downloadCsv("registrations.csv", [
        ["申込番号", "表示名", "メール", "申込日時", "状態", "待機順位"],
        ...filterRows(refreshed).map((entry) => [
          entry.id,
          entry.user.displayName,
          entry.user.email,
          formatDate(entry.appliedAt),
          registrationLabels[entry.status],
          entry.waitlistPosition?.toString() ?? "",
        ]),
      ]);
    } catch (error) {
      setExportError(errorMessage(error));
    } finally {
      exportLock.current = false;
      setIsExporting(false);
    }
  }

  if (!event.data || !registrations.data)
    return (
      <ApiState
        error={event.error || registrations.error}
        retry={() => {
          event.reload();
          registrations.reload();
        }}
      />
    );

  const all = registrations.data;

  const eventStatus = event.data.status;
  const registrationOpen = !event.data.endAt || Date.parse(event.data.endAt) > now;
  const rows = filterRows(all);
  const applied = all.filter((row) =>
    OCCUPYING_STATUSES.includes(row.status),
  ).length;
  const capacity = event.data.capacity;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/organizer/request-management" label="申込管理に戻る" />
        <PageTitle title={event.data.title}>
          <Link
            href={`/organizer/event-management/${eventId}`}
            className="flex h-14 items-center rounded-xl border border-ol-neutral-primary bg-white px-6 text-sm font-bold text-fg-neutral-primary"
          >
            イベント詳細へ
          </Link>
        </PageTitle>
      </div>

      <h2 className="text-xl font-bold text-fg-neutral-primary">申込者一覧</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <SummaryCard
          label="申込"
          value={capacity == null ? applied : `${applied} / ${capacity}`}
        />
        <SummaryCard
          label="キャンセル待ち"
          value={all.filter((row) => row.status === "waitlisted").length}
        />
        <SummaryCard
          label="キャンセル"
          value={all.filter((row) => row.status === "cancelled").length}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative min-w-60 flex-1">
          <SearchOutlined
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-neutral-secondary"
          />
          <input
            type="search"
            aria-label="氏名・申込番号で検索"
            placeholder="氏名・申込番号で検索"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className={`${CONTROL_CLASS} w-full pl-12 pr-4`}
          />
        </div>
        <SelectField
          aria-label="状態で絞り込み"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          wrapperClassName="w-44"
        >
          <option value="">すべての状態</option>
          {Object.entries(registrationLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          aria-label="並び替え"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          wrapperClassName="w-40"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <button
          type="button"
          onClick={() => registrations.reload()}
          className={`${CONTROL_CLASS} flex items-center gap-2 px-4 font-bold`}
        >
          <RefreshOutlined aria-hidden="true" />
          更新
        </button>
        <button
          type="button"
          onClick={() => void exportCsv()}
          disabled={isExporting}
          className="h-14 rounded-xl border-2 border-fg-brand-primary bg-white px-6 text-base font-bold text-fg-brand-primary disabled:opacity-50"
        >
          CSVエクスポート
        </button>
      </div>

      {exportError && (
        <ApiState error={exportError} retry={() => void exportCsv()} />
      )}
      {isExporting && (
        <section
          className="grid gap-3 rounded-xl border border-ol-neutral-primary bg-white p-6"
          role="status"
        >
          <h3 className="font-bold">CSVを作成しています</h3>
          <p className="text-sm text-fg-neutral-secondary">
            完了すると自動的にダウンロードされます。
          </p>
          <progress
            className="h-2 w-full accent-fg-brand-primary"
            aria-label="CSVを作成しています"
          />
        </section>
      )}

      {rows.length === 0 ? (
        <section
          className="grid gap-3 rounded-xl border border-ol-neutral-primary bg-white p-6"
          role="status"
        >
          <GroupOutlined className="text-fg-brand-primary" aria-hidden="true" />
          <h3 className="font-bold">
            {all.length
              ? "条件に一致する申込者はいません"
              : "申込者はまだいません"}
          </h3>
          <p className="text-sm text-fg-neutral-secondary">
            {all.length
              ? "検索条件を変更して、もう一度お試しください。"
              : "イベントに申込があると、ここに申込者が表示されます。"}
          </p>
        </section>
      ) : (
        <div className="max-h-[calc(100vh-32rem)] overflow-auto rounded-xl border border-ol-neutral-primary bg-white">
          <table className="w-full text-left">
            <thead className="sticky top-0 z-10 bg-bg-neutral-primary">
              <tr className="text-sm text-fg-neutral-secondary">
                <th scope="col" className={CELL}>
                  参加者
                </th>
                <th scope="col" className={CELL}>
                  申込番号
                </th>
                <th scope="col" className={CELL}>
                  申込日時
                </th>
                <th scope="col" className={CELL}>
                  状態
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-ol-neutral-primary">
                <td className="p-4">
                  {row.user.displayName}
                  <p className="text-xs">{row.user.email}</p>
                </td>
                <td className="p-4 break-all">{row.id}</td>
                <td className="p-4">{formatDate(row.appliedAt)}</td>
                <td className="p-4">
                  {registrationLabels[row.status]}
                  {row.status === "waitlisted" &&
                    `（${row.waitlistPosition}番）`}
                </td>
                <td className="p-4">
                  {acceptance ? (
                    canEditEvents && row.status === "confirmed" &&
                    eventStatus === "published" && registrationOpen ? (
                      <button
                        className={CONTROL}
                        type="button"
                        disabled={busy}
                        onClick={() => void checkIn(row.id)}
                      >
                        受付する：{row.user.displayName}
                      </button>
                    ) : canEditEvents && row.status === "checked_in" &&
                      eventStatus === "published" ? (
                      <button
                        className={CONTROL}
                        type="button"
                        disabled={busy}
                        onClick={() => setUndo(row.id)}
                      >
                        受付を取り消す：{row.user.displayName}
                      </button>
                    ) : (
                      "—"
                    )
                  ) : (
                    <details>
                      <summary className="cursor-pointer">詳細</summary>
                      <p>氏名：{row.user.fullName ?? "未登録"}</p>
                      {row.user.profileText && <p className="whitespace-pre-wrap">プロフィール：{row.user.profileText}</p>}
                      <p>受付日時：{formatDate(row.checkedInAt)}</p>
                    </details>
                  )}
                </td>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-ol-neutral-primary align-middle"
                >
                  <td className={CELL}>
                    <p className="text-base font-bold text-fg-neutral-primary">
                      {row.user.displayName}
                    </p>
                    {row.user.fullName && (
                      <p className="mt-1 text-xs text-fg-neutral-secondary">
                        {row.user.fullName}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-fg-neutral-secondary">
                      {row.user.email}
                    </p>
                  </td>
                  <td
                    className={`${CELL} break-all text-xs text-fg-neutral-secondary`}
                  >
                    {row.id}
                  </td>
                  <td className={`${CELL} text-sm text-fg-neutral-primary`}>
                    {formatDate(row.appliedAt)}
                  </td>
                  <td
                    className={`${CELL} text-sm font-bold ${STATUS_COLORS[row.status]}`}
                  >
                    {registrationLabels[row.status]}
                    {row.status === "waitlisted" &&
                      `（${row.waitlistPosition}番）`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
