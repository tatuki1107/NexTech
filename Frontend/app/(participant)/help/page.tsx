import HelpScreen from "../_components/HelpScreen";
import { ParticipantShell } from "../_components/ParticipantShell";

export const dynamic = "force-dynamic";

export default function HelpPage() {
  const value = process.env.NEXTECH_SUPPORT_URL;
  const supportUrl = value && /^https:\/\//.test(value) ? value : null;
  return <ParticipantShell active="mypage" showBack><HelpScreen supportUrl={supportUrl} /></ParticipantShell>;
}
