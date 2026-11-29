
"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import styles from "./participant-feedback.module.css";

export default function FeedbackReceipt({ title, description, receiptNumber, detail, backHref, backLabel }: {
  title: ReactNode; description: ReactNode; receiptNumber: string; detail: string; backHref: string; backLabel: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className={styles.receipt}>
      <span className={styles.resultIcon}><CheckOutlined aria-hidden="true" /></span>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className={styles.receiptDescription}>{description}</p>
      <div className={styles.info}>
        <p className={styles.receiptNumber}><strong>受付番号</strong> <span>{receiptNumber}</span></p>
        <p>{detail}</p>
      </div>
      <Link className={styles.primary} href={backHref}>{backLabel}</Link>
    </section>
  );
}
