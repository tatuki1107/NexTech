import EmailOutlined from "@mui/icons-material/EmailOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import styles from "./participant-extras.module.css";

export default function ParticipantStatus({ kind, detail, action, onAction }: {
  kind: "search" | "mail" | "warning";
  detail: string;
  action?: string;
  onAction?: () => void;
}) {
  const Icon = kind === "search" ? SearchOutlined : kind === "mail" ? EmailOutlined : WarningAmberOutlined;
  const title = kind === "search" ? "検索結果がありません" : kind === "mail" ? "通知はまだありません" : "読み込めませんでした";
  return (
    <section className={styles.stateCard} role={kind === "warning" ? "alert" : "status"}>
      <Icon className={kind === "warning" ? styles.warning : styles.blue} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{detail}</p>
      {action && onAction && <button type="button" className={styles.outlineButton} onClick={onAction}>{action}</button>}
    </section>
  );
}
