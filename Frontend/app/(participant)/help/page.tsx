import HelpScreen from "../_components/HelpScreen";
import { ParticipantShell } from "../_components/ParticipantShell";

export default function HelpPage() {
  return <ParticipantShell active="mypage" showBack feedbackLayout><HelpScreen /></ParticipantShell>;
}
