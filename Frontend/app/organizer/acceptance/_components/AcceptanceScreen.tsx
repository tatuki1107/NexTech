"use client";

import Link from "next/link";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useRef, useState } from "react";

import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import SelectField from "../../_components/SelectField";
import {
  apiRequest,
  errorMessage,
  managedEventPath,
  type ManagedEvent,
  type Registration,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import ConfirmDialog from "../../event-management/_components/ConfirmDialog";
import SummaryCard from "../../request-management/_components/SummaryCard";
import {
  countRegistrations,
  isOccupyingStatus,
} from "../_lib/registration-count";

// 受付の現場向けの表示名。参加確定は「まだ受付していない」ことが伝わるよう「未受付」とする
const ACCEPTANCE_STATUS_LABELS: Record<Registration["status"], string> = {
  pending: "確認待ち",
  confirmed: "未受付",
  checked_in: "受付済",
  no_show: "欠席",
  waitlisted: "キャンセル待ち",
  cancelled: "キャンセル",
};

const FILTER_OPTIONS: { value: "" | Registration["status"]; label: string }[] =
  [
    { value: "", label: "すべて" },
    { value: "confirmed", label: "未受付" },
    { value: "checked_in", label: "受付済" },
    { value: "no_show", label: "欠席" },
  ];

const CONTROL_CLASS =
  "h-14 rounded-xl border border-ol-neutral-primary bg-white text-base text-fg-neutral-primary placeholder:text-fg-neutral-secondary focus:outline-2 focus:outline-fg-brand-primary";
const CELL = "px-6 py-4";
const ROW_BUTTON =
  "flex h-12 w-40 items-center justify-center rounded-xl border-2 text-base font-bold disabled:opacity-50";

export default function AcceptanceScreen({ eventId }: { eventId: string }) {
  const { organization, canEditEvents } = useOrganizer();
  const event = useResource<ManagedEvent>(
    managedEventPath(organization.id, eventId),
  );
  const registrations = useResource<Registration[]>(
    `/events/${eventId}/registrations`,
    true,
  );
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [undoTargetId, setUndoTargetId] = useState<string | null>(null);
  const lock = useRef(false);

  async function changeCheckIn(id: string, isUndo: boolean) {
    if (lock.current) return;
    lock.current = true;
    setIsBusy(true);
    setError("");
    try {
      await apiRequest(`/events/${eventId}/registrations/${id}/check-in`, {
        method: isUndo ? "DELETE" : "POST",
        ...(isUndo ? {} : { body: "{}" }),
      });
      setUndoTargetId(null);
      registrations.reload();
    } catch (e) {
      setError(errorMessage(e));
      setUndoTargetId(null);
    } finally {
      lock.current = false;
      setIsBusy(false);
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
  const counts = countRegistrations(all);
  // キャンセル待ち・キャンセルの人は会場で受付しないため、一覧に出さない
  const attendees = all.filter((row) => isOccupyingStatus(row.status));
  const canOperate = canEditEvents && event.data.status === "published";
  const search = keyword.trim().toLocaleLowerCase();
  // 表示名の文字順で固定する(漢字は読み仮名がないため、厳密な五十音順にはならない)
  const rows = attendees
    .filter(
      (row) =>
        (!status || row.status === status) &&
        [row.user.displayName, row.user.fullName, row.user.email, row.id].some(
          (value) => value?.toLocaleLowerCase().includes(search),
        ),
    )
    .sort((first, second) =>
      first.user.displayName.localeCompare(second.user.displayName, "ja"),
    );
  const undoTarget = all.find((row) => row.id === undoTargetId);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link
          href="/organizer/acceptance"
          className="flex w-fit items-center gap-2 text-sm text-fg-neutral-secondary"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          当日受付に戻る
        </Link>
        <PageTitle title={event.data.title}>
          <Link
            href={`/organizer/event-management/${eventId}`}
            className="flex h-14 items-center rounded-xl border border-ol-neutral-primary bg-white px-6 text-sm font-bold text-fg-neutral-primary"
          >
            イベント詳細へ
          </Link>
        </PageTitle>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <SummaryCard label="申込" value={counts.applied} />
        <SummaryCard label="受付済み" value={counts.checkedIn} />
        <SummaryCard label="未受付" value={counts.notCheckedIn} />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative min-w-60 flex-1">
          <SearchOutlined
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-neutral-secondary"
          />
          <input
            type="search"
            aria-label="氏名または申込番号で検索"
            placeholder="氏名または申込番号で検索"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className={`${CONTROL_CLASS} w-full pl-12 pr-4`}
          />
        </div>
        <SelectField
          aria-label="状態で絞り込み"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          wrapperClassName="w-40"
        >
          {FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        {/* 別の端末で受付した結果を反映するための再取得 */}
        <button
          type="button"
          onClick={() => registrations.reload()}
          className={`${CONTROL_CLASS} flex items-center gap-2 px-4 font-bold`}
        >
          <RefreshOutlined aria-hidden="true" />
          更新
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-fg-warning-primary">
          {error}
        </p>
      )}

      {rows.length === 0 ? (
        <section
          className="grid gap-3 rounded-xl border border-ol-neutral-primary bg-white p-6"
          role="status"
        >
          <GroupOutlined className="text-fg-brand-primary" aria-hidden="true" />
          <h3 className="font-bold">
            {attendees.length
              ? "条件に一致する申込者はいません"
              : "申込者はまだいません"}
          </h3>
          <p className="text-sm text-fg-neutral-secondary">
            {attendees.length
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
                  参加者氏名
                </th>
                <th scope="col" className={CELL}>
                  申込番号
                </th>
                <th scope="col" className={CELL}>
                  状態
                </th>
                <th scope="col" className={CELL}>
                  受付
                </th>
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
                  </td>
                  <td
                    className={`${CELL} break-all text-xs text-fg-neutral-secondary`}
                  >
                    {row.id}
                  </td>
                  <td
                    className={`${CELL} text-sm font-bold ${
                      row.status === "checked_in"
                        ? "text-fg-accent-green"
                        : row.status === "confirmed"
                          ? "text-fg-neutral-primary"
                          : "text-fg-neutral-secondary"
                    }`}
                  >
                    {ACCEPTANCE_STATUS_LABELS[row.status]}
                  </td>
                  <td className={CELL}>
                    {canOperate && row.status === "confirmed" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`${row.user.displayName}を受付する`}
                        onClick={() => void changeCheckIn(row.id, false)}
                        className={`${ROW_BUTTON} border-fg-brand-primary bg-fg-brand-primary text-fg-inverse-primary`}
                      >
                        受付する
                      </button>
                    ) : canOperate && row.status === "checked_in" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`${row.user.displayName} 受付済(押すと取り消し)`}
                        onClick={() => setUndoTargetId(row.id)}
                        className={`${ROW_BUTTON} border-fg-accent-green bg-bg-accent-green text-fg-accent-green`}
                      >
                        受付済
                      </button>
                    ) : (
                      <span className="text-fg-neutral-secondary">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        isOpen={undoTarget !== undefined}
        title="受付を取り消しますか？"
        description={
          undoTarget
            ? `${undoTarget.user.displayName}さんの受付を取り消し、未受付の状態に戻します。`
            : ""
        }
        confirmLabel={isBusy ? "処理中…" : "取り消す"}
        cancelLabel="戻る"
        isBusy={isBusy}
        onConfirm={() => {
          if (undoTargetId) void changeCheckIn(undoTargetId, true);
        }}
        onCancel={() => {
          if (!isBusy) setUndoTargetId(null);
        }}
      />
    </div>
  );
}
