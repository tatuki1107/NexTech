import Link from "next/link";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import styles from "./participant-extras.module.css";

export default function ParticipantSettingsLinks() {
  return (
    <nav className={styles.menu} aria-label="設定メニュー">
      <Link href="#profile">プロフィール編集 <ChevronRightOutlined aria-hidden="true" /></Link>
      <Link href="/settings/privacy">プライバシー設定 <ChevronRightOutlined aria-hidden="true" /></Link>
      <Link href="/help">ヘルプ・お問い合わせ <ChevronRightOutlined aria-hidden="true" /></Link>
      <Link href="/legal">利用規約・プライバシー <ChevronRightOutlined aria-hidden="true" /></Link>
    </nav>
  );
}
