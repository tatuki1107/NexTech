"use client";

import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { organizerPath, tokyoDate, type ManagedEvent } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import { isEventOnAcceptanceDate } from "../_lib/acceptance-date";
import AcceptanceEventCard from "./AcceptanceEventCard";

export default function AcceptanceEventsScreen() {
  const { organization } = useOrganizer();
  const { data, error, reload } = useResource<ManagedEvent[]>(
    organizerPath(organization.id) + "/events",
    true,
  );
  // 申込管理と役割が重ならないよう、今日(日本時間)開催のイベントだけを出す
  const today = tokyoDate();
  const events = data?.filter((event) => isEventOnAcceptanceDate(event, today));

  return (
    <div className="space-y-8">
      <PageTitle title="当日受付" />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-fg-neutral-primary">
            本日開催のイベント
          </h2>
          {events && (
            <p className="text-sm text-fg-neutral-primary">{events.length}件</p>
          )}
        </div>

        {!events ? (
          <ApiState error={error} retry={reload} />
        ) : events.length === 0 ? (
          <p className="rounded-xl border border-ol-neutral-primary bg-white p-8 text-center text-sm text-fg-neutral-secondary">
            本日開催の公開イベントはありません。
          </p>
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <AcceptanceEventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
