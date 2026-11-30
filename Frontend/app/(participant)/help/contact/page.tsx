
import SupportContactForm from "../../_components/SupportContactForm";
import { ParticipantShell } from "../../_components/ParticipantShell";

export const dynamic = "force-dynamic";

export default function ContactPage() {
  const external = process.env.NEXTECH_SUPPORT_URL;
  return (
    <ParticipantShell active="mypage" showBack feedbackLayout backHref="/help">
      <SupportContactForm supportUrl={external?.startsWith("https://") ? external : undefined} />
    </ParticipantShell>
  );
}
