
import { notFound } from "next/navigation";
import AdminShell from "../../_components/AdminShell";
import EventReportDetail from "../../_components/EventReportDetail";
import { ID_PATTERN } from "../../_lib/filters";

export default async function ReportDetailsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  if (!ID_PATTERN.test(eventId)) notFound();
  return <AdminShell><EventReportDetail key={eventId} eventId={eventId} /></AdminShell>;
}
