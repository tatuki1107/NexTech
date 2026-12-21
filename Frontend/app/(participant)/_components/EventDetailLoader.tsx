"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useScheduledRefresh } from "../_lib/use-scheduled-refresh";
import { useApiData } from "../_lib/use-api-data";
import type { ParticipantEvent, Registration } from "../_lib/types";
import type { ReactNode } from "react";
import type { RegistrationResult } from "../_lib/registration-result";
import { RegistrationResultDialog } from "./RegistrationResultDialog";
import { EventDetail } from "./EventDetail";
import { ApiState } from "./ApiState";
import { ParticipantShell } from "./ParticipantShell";
import { useParticipant } from "./ParticipantProvider";
function RegistrationDetail({ id, onChanged }: { id: string; onChanged: (result: RegistrationResult) => void }) {
  const { data, loading, error, reload } = useApiData<Registration[]>(
    "/me/registrations",
    true,
  );
  const registration = data?.find((row) => row.eventId === id);
  if (!registration)
    return (
      <ParticipantShell showBack>
        <ApiState loading={loading} error={error} retry={reload} />
        {data && (
          <section className="empty-state">
            <h1>イベントが見つかりません</h1>
            <p>公開が終了したか、削除された可能性があります。</p>
          </section>
        )}
        <Link href="/mypage">マイページへ戻る</Link>
      </ParticipantShell>
    );
  return (
    <EventDetail
      onChanged={onChanged}
      event={{
        ...registration.event,
        effectiveStartAt: registration.effectiveStartAt,
        registrationStatus:
          registration.status === "cancelled" ? null : registration.status,
        isArchived: true,
        description:
          "このイベントは現在公開されていません。以下はご自身の申込履歴です。",
        categoryName: registration.event.category?.name ?? "カテゴリ未設定",
        organizerName: registration.event.organizer.name,
        applicationDeadline: null,
        applicationCount: registration.event.confirmedCount,
        seatsLeft: Math.max(
          0,
          (registration.event.capacity ?? 0) - registration.event.confirmedCount,
        ),
      }}
    />
  );
}

export function EventDetailLoader({ id }: { id: string }) {
  const session = useParticipant();
  const [result, setResult] = useState<{ eventId: string; userId: string | undefined; value: RegistrationResult }>();
  const restoreFocus = useRef(false);
  const { data, loading, error, errorStatus, reload } = useApiData<{
    data: ParticipantEvent;
  }>(
    `/events/${encodeURIComponent(id)}`,
    false,
    session.user?.id ?? "guest",
    !session.loading,
  );
  useScheduledRefresh([data?.data.onlineUrlAvailableAt, data?.data.endAt], reload);
  const onChanged = (value: RegistrationResult) => {
    setResult({ eventId: id, userId: session.user?.id, value });
    reload();
  };
  let content: ReactNode;
  if (errorStatus === 404 && session.user) {
    content = <RegistrationDetail id={id} onChanged={onChanged} />;
  } else if (!data) {
    content = (
      <ParticipantShell showBack>
        <ApiState loading={loading} error={error} retry={reload} />
        <Link href="/">イベント一覧へ戻る</Link>
      </ParticipantShell>
    );
  } else {
    const event = data.data;
    content = <EventDetail event={{
      ...event,
      description: event.description ?? "",
      categoryName: event.category.name,
      organizerName: event.organizer.name,
      applicationDeadline: event.applicationDeadline ?? null,
      applicationCount: event.confirmedCount,
      seatsLeft: Math.max(0, event.capacity - event.confirmedCount),
    }} onChanged={onChanged} />;
  }
  const activeResult = result?.eventId === id && result.userId === session.user?.id ? result : undefined;
  useEffect(() => {
    if (activeResult || !restoreFocus.current) return;
    // The detail request can still be pending when the result dialog is dismissed.
    const observer = new MutationObserver(() => restore());
    const restore = () => {
      const heading = document.getElementById("event-detail-title");
      if (!heading) return;
      restoreFocus.current = false;
      observer.disconnect();
      heading.focus();
      heading.scrollIntoView({ block: "start" });
    };
    observer.observe(document.body, { childList: true, subtree: true });
    restore();
    return () => { observer.disconnect(); restoreFocus.current = false; };
  }, [activeResult, id]);
  return <>
    {content}
    {activeResult && <RegistrationResultDialog key={activeResult.value.status} result={activeResult.value} onClose={() => {
      restoreFocus.current = true;
      setResult(undefined);
    }} />}
  </>;
}
