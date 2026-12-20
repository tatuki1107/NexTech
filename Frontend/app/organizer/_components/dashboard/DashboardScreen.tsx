"use client";

import Link from "next/link";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import HowToRegOutlined from "@mui/icons-material/HowToRegOutlined";
import { useState } from "react";

import { ApiState, PageTitle } from "../ApiState";
import { useOrganizer } from "../OrganizerProvider";
import {
  eventView,
  organizerPath,
  tokyoDate,
  type ManagedEvent,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import { isEventOnAcceptanceDate } from "../../acceptance/_lib/acceptance-date";
import EventCard from "../../event-management/_components/EventCard";
import { CARD_BUTTON } from "../../event-management/_lib/card-button";
import { calculateRate } from "../../event-management/_lib/event";
import QuickActionCard from "./QuickActionCard";
import StatCard from "./StatCard";

/** まだ終了していないか。終了日時がなければ開始日時で判定する */
function isUpcoming(event: ManagedEvent, now: number) {
  const end = event.endAt ?? event.startAt;
  return end !== null && Date.parse(end) >= now;
}

const TIME_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
});
const DAY_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
});
const VALUE_COLOR = "text-fg-brand-primary";

export default function DashboardScreen() {
  const { organization, canEditEvents } = useOrganizer();
  const {
    data: events,
    error,
    reload,
  } = useResource<ManagedEvent[]>(
    organizerPath(organization.id) + "/events",
    true,
  );
  // 画面を開いた時点の時刻で判定する(描き直しのたびに時刻が変わらないようにするため)
  const [now] = useState(() => Date.now());

  const published =
    events?.filter((event) => event.status === "published") ?? [];
  const upcoming = published.filter((event) => isUpcoming(event, now));
  const next = upcoming
    .filter((event) => event.startAt && Date.parse(event.startAt) > now)
    .sort((a, b) => a.startAt!.localeCompare(b.startAt!))[0];
  const today = tokyoDate();
  const todayCount = published.filter((event) =>
    isEventOnAcceptanceDate(event, today),
  ).length;
  const draftCount =
    events?.filter((event) => event.status === "draft").length ?? 0;
  const waitlistEventCount = upcoming.filter(
    (event) => event.waitlistCount > 0,
  ).length;
  const isNextToday = next ? isEventOnAcceptanceDate(next, today) : false;

  const quickActions = [
    {
      title: "申込状況を確認",
      description: "申込数とキャンセル待ちを確認",
      href: "/organizer/request-management",
      icon: <AssignmentOutlined />,
    },
    {
      title: "当日受付を開く",
      description:
        todayCount > 0
          ? `本日開催のイベント ${todayCount}件`
          : "本日開催のイベントはありません",
      href: "/organizer/acceptance",
      icon: <HowToRegOutlined />,
    },
    {
      title: "分析レポートを見る",
      description: "参加率やカテゴリ別の傾向を確認",
      href: "/organizer/analytics-report",
      icon: <BarChartOutlined />,
    },
  ];

  return (
    <div className="space-y-10">
      <PageTitle
        title="ダッシュボード"
        description="運営状況の要点と、よく使う操作"
      >
        {canEditEvents && (
          <Link
            href="/organizer/event-management/new"
            className="flex h-14 items-center gap-2 rounded-xl bg-fg-brand-primary px-6 font-bold text-fg-inverse-primary"
          >
            <span aria-hidden="true">＋</span>
            新規イベント作成
          </Link>
        )}
      </PageTitle>

      {!events ? (
        <ApiState error={error} retry={reload} />
      ) : (
        <>
          <section
            aria-label="集計"
            className="grid grid-cols-2 gap-6 xl:grid-cols-4"
          >
            <StatCard
              label="公開中イベント"
              value={String(published.length)}
              note={`下書き ${draftCount}件`}
              valueClassName={VALUE_COLOR}
            />
            <StatCard
              label="参加予定者"
              value={String(
                upcoming.reduce((sum, event) => sum + event.confirmedCount, 0),
              )}
              note="これから開催するイベントの申込合計"
              valueClassName={VALUE_COLOR}
            />
            <StatCard
              label="キャンセル待ち"
              value={String(
                upcoming.reduce((sum, event) => sum + event.waitlistCount, 0),
              )}
              note={`${waitlistEventCount}イベント`}
              valueClassName={VALUE_COLOR}
            />
            <StatCard
              label="次回開催"
              value={
                next?.startAt ? DAY_FORMAT.format(new Date(next.startAt)) : "—"
              }
              note={
                next?.startAt
                  ? `${TIME_FORMAT.format(new Date(next.startAt))} 開始`
                  : "予定なし"
              }
              valueClassName={VALUE_COLOR}
            />
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-fg-neutral-primary">
              クイックアクション
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {quickActions.map((action) => (
                <QuickActionCard key={action.href} {...action} />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-fg-neutral-primary">
              次の開催
            </h2>
            {next ? (
              <EventCard
                event={eventView(next)}
                summary={`申込 ${next.confirmedCount} / 定員 ${next.capacity ?? "未設定"}　待機 ${next.waitlistCount}`}
                rate={calculateRate(next.confirmedCount, next.capacity ?? 0)}
                rateLabel="申込率"
                actions={
                  <>
                    {/* 当日だけ、受付にすぐ移れるようにする */}
                    {isNextToday && (
                      <Link
                        href={`/organizer/acceptance/${next.id}`}
                        className={CARD_BUTTON.success}
                      >
                        受付
                      </Link>
                    )}
                    <Link
                      href={`/organizer/event-management/${next.id}`}
                      className={CARD_BUTTON.brand}
                    >
                      詳細
                    </Link>
                  </>
                }
              />
            ) : (
              <p className="rounded-xl border border-ol-neutral-primary bg-white p-8 text-center text-sm text-fg-neutral-secondary">
                開催予定の公開イベントはありません。
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
