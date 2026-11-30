"use client";

import Link from "next/link";
import AlignmentResult from "@/app/_components/AlignmentResult";
import styles from "@/app/_components/alignment.module.css";
import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { eventView, managedEventPath } from "../../_lib/api";
import type { ManagedEvent } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import EventSummary from "./EventSummary";

export default function EventResult({ eventId, expected }: { eventId: string; expected: "published" | "cancelled" }) {
  const { organization } = useOrganizer();
  const { data, error, reload } = useResource<ManagedEvent>(managedEventPath(organization.id, eventId));
  const published = expected === "published";
  return (
    <>
      <PageTitle title="イベント管理" description="イベントの作成・申込状況を管理します" />
      <section className={styles.panel + " " + styles.centerPanel}>
        {!data ? <ApiState error={error} retry={reload} /> : data.status !== expected ? (
          <AlignmentResult title="イベントの状態が更新されています"
            description="イベント管理から現在の状態をご確認ください。" icon="warning">
            <Link className={styles.primary} href="/organizer/event-management">イベント管理へ</Link>
          </AlignmentResult>
        ) : (
          <AlignmentResult title={published ? "イベントを公開しました" : "イベントを中止しました"}
            description={published ? "参加者向けのイベントページが公開されました。" : "公開状態を「中止」に変更し、申込・操作履歴を保持しました。"}
            icon={published ? "check" : "warning"}>
            {published && <EventSummary event={eventView(data)} />}
            <div className={published ? styles.actions : ""}>
              {published && <Link className={styles.secondary} href={`/events/${data.id}`}>公開ページを見る</Link>}
              <Link className={styles.primary} href="/organizer/event-management">{published ? "イベント管理へ" : "イベント一覧へ戻る"}</Link>
            </div>
          </AlignmentResult>
        )}
      </section>
    </>
  );
}
