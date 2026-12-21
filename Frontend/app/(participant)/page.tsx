import { EventSearch } from "@/app/(participant)/_components/EventSearch";
import { ParticipantShell } from "@/app/(participant)/_components/ParticipantShell";
import { Suspense } from "react";

export default async function Home({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  return (
    <ParticipantShell active="search">
      <section className="page-heading top-page-heading">
        <h1>
          学びたいイベントを
          <br />
          見つけよう
        </h1>
      </section>
      <Suspense
        fallback={<p className="empty-state">イベントを読み込んでいます…</p>}
      >
        <EventSearch key={JSON.stringify(query)} />
      </Suspense>
    </ParticipantShell>
  );
}
