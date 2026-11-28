
"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";
import KeyboardArrowDownOutlined from "@mui/icons-material/KeyboardArrowDownOutlined";
import styles from "./participant-feedback.module.css";

export function FieldLabel({ children, required = true }: { children: string; required?: boolean }) {
  return <span>{children} <small className={required ? styles.required : styles.optional}>{required ? "必須" : "任意"}</small></span>;
}

export function FeedbackSelect({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <FieldLabel>{label}</FieldLabel>
      <span className={styles.selectWrap}>
        <select className={styles.control} name={name} defaultValue="" required>{children}</select>
        <KeyboardArrowDownOutlined aria-hidden="true" />
      </span>
    </label>
  );
}

export function FeedbackTextarea({ label, name, placeholder, limit, required = false }: {
  label: string; name: string; placeholder: string; limit: number; required?: boolean;
}) {
  const [value, setValue] = useState("");
  const counter = useId();
  return (
    <label className={styles.field}>
      <FieldLabel required={required}>{label}</FieldLabel>
      <textarea name={name} value={value} onChange={(event) => setValue(event.target.value)}
        aria-describedby={counter} className={styles.control} maxLength={limit} placeholder={placeholder} required={required} />
      <span id={counter} className={styles.counter}>{value.length} / {limit}</span>
    </label>
  );
}
