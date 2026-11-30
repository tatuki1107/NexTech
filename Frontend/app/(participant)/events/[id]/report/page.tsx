
import EventReportForm from "../../../_components/EventReportForm";
import { ParticipantShell } from "../../../_components/ParticipantShell";
import { RequireLogin } from "../../../_components/RequireLogin";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <ParticipantShell showBack feedbackLayout backHref={"/events/" + encodeURIComponent(id)}>
      <RequireLogin><EventReportForm eventId={id} /></RequireLogin>
    </ParticipantShell>
  );
}
