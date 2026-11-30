"use client";

import EmailOutlined from "@mui/icons-material/EmailOutlined";
import VisibilityOffOutlined from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { useId, useState } from "react";
import type { ComponentPropsWithoutRef } from "react";
import styles from "./alignment.module.css";

export default function AccountField({ label, type, ...props }: ComponentPropsWithoutRef<"input"> & { label: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <div className={styles.accountField}>
      <label htmlFor={id}>{label}</label>
      <div>
        <input {...props} id={id} type={isPassword && visible ? "text" : type} />
        {type === "email" && <EmailOutlined aria-hidden="true" />}
        {isPassword && (
          <button type="button" aria-label={visible ? "パスワードを隠す" : "パスワードを表示"}
            aria-controls={id} onClick={() => setVisible(!visible)}>
            {visible ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
          </button>
        )}
      </div>
    </div>
  );
}
