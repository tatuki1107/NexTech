"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import AccountField from "@/app/_components/AccountField";
import AccountLayout from "@/app/_components/AccountLayout";
import styles from "@/app/_components/alignment.module.css";
import { apiRequest, errorMessage } from "../_lib/api";

export default function CreateOrganization({ onCreated, termsPublished }: { onCreated: () => void; termsPublished: boolean }) {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/organizers", {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          slug: form.get("slug"),
          ...(form.get("description") ? { description: form.get("description") } : {}),
          ...(form.get("contactEmail") ? { contactEmail: form.get("contactEmail") } : {}),
        }),
      });
      onCreated();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccountLayout role="organizer">
      <form method="post" onSubmit={submit} className={styles.stack}>
        <p className={styles.badge}>初回ログイン時のみ</p>
        <div><h1 className={styles.accountTitle}>主催者組織を作成</h1><p className={styles.muted}>イベントページに表示される組織情報を登録してください。</p></div>
        <AccountField label="組織名" name="name" placeholder="例：NexTech Community" maxLength={100} required />
        <AccountField label="識別名（半角英数字・ハイフン）" name="slug" placeholder="nextech-community"
          pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} required />
        <AccountField label="連絡先メール" type="email" name="contactEmail" placeholder="organizer@example.com" maxLength={254} />
        <label className={styles.fieldLabel}>組織紹介
          <textarea name="description" rows={3} className={styles.fieldControl} maxLength={3000} placeholder="活動内容や開催するイベントについて入力" />
        </label>
        {termsPublished && <label className={styles.check}><input type="checkbox" required /> 主催者向け<Link href="/legal?tab=organizer">利用規約</Link>を確認しました</label>}
        {error && <p role="alert" className={styles.formError}>{error}</p>}
        <button className={styles.primary} disabled={isSubmitting}>{isSubmitting ? "作成中…" : "組織を作成して開始"}</button>
      </form>
    </AccountLayout>
  );
}
