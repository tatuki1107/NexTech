import type { ReactNode } from "react";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import MailOutlineOutlined from "@mui/icons-material/MailOutlineOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import styles from "./alignment.module.css";

export default function AlignmentResult({ title, description, icon = "check", children }: {
  title: string;
  description?: string;
  icon?: "check" | "mail" | "warning";
  children?: ReactNode;
}) {
  const Icon = icon === "mail" ? MailOutlineOutlined : icon === "warning" ? WarningAmberOutlined : CheckOutlined;
  return (
    <div className={styles.result}>
      <span className={styles.resultIcon}><Icon aria-hidden="true" /></span>
      <h1>{title}</h1>
      {description && <p className={styles.muted}>{description}</p>}
      {children}
    </div>
  );
}
