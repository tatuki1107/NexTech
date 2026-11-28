import PrivacySettings from "../../_components/PrivacySettings";
import { ParticipantShell } from "../../_components/ParticipantShell";
import { RequireLogin } from "../../_components/RequireLogin";

export default function PrivacyPage() {
  return <ParticipantShell active="mypage" showBack><RequireLogin><PrivacySettings /></RequireLogin></ParticipantShell>;
}
