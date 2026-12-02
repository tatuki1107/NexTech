"use client";

import Link from "next/link";

import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { eventView, organizerPath, type ManagedEvent } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import { calculateRate } from "../_lib/event";
import EventCard from "./EventCard";
import EventManagementActions from "./EventManagementActions";

export default function EventsScreen() {
  const { organization, canEditEvents } = useOrganizer();
  const {
    data: events,
    error,
    reload,
  } = useResource<ManagedEvent[]>(
    organizerPath(organization.id) + "/events",
    true,
  );

  return (
    <div className="space-y-8">
      <PageTitle
        title="イベント管理"
        description="イベントの作成・申込状況を管理します"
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

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-fg-neutral-primary">
          すべてのイベント
        </h2>

        {!events ? (
          <ApiState error={error} retry={reload} />
        ) : events.length === 0 ? (
          <p className="rounded-xl border border-ol-neutral-primary bg-white p-8 text-center text-sm text-fg-neutral-secondary">
            イベントはまだありません。「新規イベント作成」から追加できます。
          </p>
        ) : (
          <div className="space-y-4">
            {events.map((event) => {
              const view = eventView(event);

              return (
                <EventCard
                  key={event.id}
                  event={view}
                  summary={`申込 ${event.confirmedCount} / 定員 ${event.capacity ?? "未設定"}　待機 ${event.waitlistCount}`}
                  rate={calculateRate(
                    event.confirmedCount,
                    event.capacity ?? 0,
                  )}
                  rateLabel="申込率"
                  actions={
                    <EventManagementActions
                      event={view}
                      onChanged={reload}
                      canEdit={canEditEvents}
                      variant="list"
                    />
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
