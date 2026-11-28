import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./alignment.module.css";

export type AccountRole = "participant" | "organizer" | "admin";

const branding = {
  organizer: {
    eyebrow: "ORGANIZER CONSOLE",
    title: <>イベント運営を、<br />ひとつの場所で。</>,
    description: "イベントの公開、申込者の管理、分析までをスムーズに行えます。",
    footer: "© NexTech",
  },
  admin: {
    eyebrow: "SERVICE ADMINISTRATION",
    title: "サービス運営管理",
    description: "公開イベント、主催者、参加状況を安全に確認・管理します。",
    footer: "株式会社シップス 運営担当者専用",
  },
};

export const accountPaths = {
  participant: { login: "/login", reset: "/password-reset", home: "/mypage" },
  organizer: { login: "/organizer/login", reset: "/organizer/password-reset", home: "/organizer" },
  admin: { login: "/admin/login", reset: "/admin/password-reset", home: "/admin" },
};

export function Wordmark() {
  return <Link href="/" aria-label="NexTech トップ" className={styles.wordmark}><span aria-hidden="true">N</span> NexTech</Link>;
}

export default function AccountLayout({ role, children }: { role: AccountRole; children: ReactNode }) {
  if (role === "participant") {
    return (
      <main className={styles.mobileAccount}>
        <header><Wordmark /></header>
        <div className={styles.mobileForm}>{children}</div>
      </main>
    );
  }

  const brand = branding[role];
  return (
    <main className={styles.desktopAccount}>
      <aside className={styles.brand}>
        <Wordmark />
        <div>
          <p className={styles.eyebrow}>{brand.eyebrow}</p>
          <h2>{brand.title}</h2>
          <p>{brand.description}</p>
        </div>
        <small>{brand.footer}</small>
      </aside>
      <div className={styles.accountBody}>
        <section className={styles.accountCard}>{children}</section>
      </div>
    </main>
  );
}
