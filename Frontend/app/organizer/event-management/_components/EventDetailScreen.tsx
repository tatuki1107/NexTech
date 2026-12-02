"use client";

import Link from "next/link";

import { ApiState } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import {
  eventView,
  formatDate,
  managedEventPath,
  type ManagedEvent,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import DetailCard from "./detail/DetailCard";
import DetailRow from "./detail/DetailRow";
import EventManagementActions from "./EventManagementActions";
import StatusBadge from "./StatusBadge";

const FORMAT_LABELS = {
  online: "オンライン",
  offline: "会場開催",
  hybrid: "ハイブリッド",
} as const;

const SUB_BUTTON =
  "flex h-14 items-center justify-center rounded-xl border-2 border-fg-brand-primary text-sm font-bold text-fg-brand-primary";

export default function EventDetailScreen({ eventId }: { eventId: string }) {
  const { organization, canEditEvents } = useOrganizer();
  const {
    data: event,
    error,
    reload,
  } = useResource<ManagedEvent>(managedEventPath(organization.id, eventId));

  if (!event) return <ApiState error={error} retry={reload} />;

  const view = eventView(event);
  const canEditThisEvent =
    canEditEvents && view.status !== "cancelled" && view.status !== "ended";
  const capacityText =
    event.capacity == null ? "未設定" : `${event.capacity}名`;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link
          href="/organizer/event-management"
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
          イベント一覧に戻る
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-3xl font-bold text-fg-neutral-primary">
              {event.title}
            </h1>
            <StatusBadge status={view.status} />
          </div>
          {canEditThisEvent && (
            <Link
              href={`/organizer/event-management/${event.id}/edit`}
              className="flex h-14 shrink-0 items-center rounded-xl bg-fg-brand-primary px-8 text-sm font-bold text-fg-inverse-primary"
            >
              イベントを編集
            </Link>
          )}
        </div>
        <EventManagementActions
          event={view}
          onChanged={reload}
          canEdit={canEditEvents}
          variant="detail"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <DetailCard title="イベント情報">
          <dl>
            <DetailRow
              label="開催日時"
              value={`${formatDate(event.startAt)} 〜 ${formatDate(event.endAt)}`}
            />
            <DetailRow
              label="開催形式"
              value={event.format ? FORMAT_LABELS[event.format] : "未設定"}
            />
            <DetailRow label="開催場所" value={event.venueName || "未設定"} />
            <DetailRow label="住所" value={event.address || "未設定"} />
            <DetailRow label="配信URL" value={event.onlineUrl ?? "未設定"} />
            <DetailRow label="定員" value={capacityText} />
            <DetailRow
              label="カテゴリ"
              value={event.category?.name ?? "未設定"}
            />
            <DetailRow
              label="タグ"
              value={event.tags.map((tag) => tag.name).join(" / ") || "なし"}
            />
          </dl>
        </DetailCard>

        <DetailCard title="申込状況">
          <dl>
            <DetailRow
              label="申込"
              value={`${event.confirmedCount} / ${capacityText}`}
              valueClassName="text-fg-brand-primary"
            />
            <DetailRow
              label="キャンセル待ち"
              value={`${event.waitlistCount}名`}
            />
          </dl>
          <div className="mt-4 space-y-3">
            <Link
              href={`/organizer/request-management/${event.id}`}
              className={SUB_BUTTON}
            >
              申込者一覧を見る
            </Link>
            <Link
              href={`/organizer/acceptance/${event.id}`}
              className={SUB_BUTTON}
            >
              受付画面を開く
            </Link>
          </div>
        </DetailCard>
      </div>

      <DetailCard title="イベント内容">
        <p className="whitespace-pre-wrap text-base text-fg-neutral-primary">
          {event.description || "未設定"}
        </p>
        <h3 className="mt-8 text-base font-bold text-fg-neutral-primary">
          参加条件
        </h3>
        <p className="mt-2 whitespace-pre-wrap text-base text-fg-neutral-primary">
          {event.participationConditions || "なし"}
        </p>
        <dl className="mt-8">
          <DetailRow
            label="申込受付開始"
            value={formatDate(event.applicationStartAt)}
          />
          <DetailRow
            label="申込期限"
            value={formatDate(event.applicationDeadline)}
          />
          <DetailRow
            label="キャンセル待ち"
            value={event.waitlistEnabled ? "受け付ける" : "受け付けない"}
          />
          <DetailRow label="最終更新" value={formatDate(event.updatedAt)} />
        </dl>
      </DetailCard>
    </div>
  );
}
