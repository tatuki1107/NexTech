import { notFound } from "next/navigation";
import EventResult from "../../_components/EventResult";

export default async function EventResultPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ id }, { status }] = await Promise.all([params, searchParams]);
  if (status !== "published" && status !== "cancelled") notFound();
  return <EventResult eventId={id} expected={status} />;
}
