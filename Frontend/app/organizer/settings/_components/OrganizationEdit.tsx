"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import AccountField from "@/app/_components/AccountField";
import SystemState from "@/app/_components/SystemState";
import styles from "@/app/_components/alignment.module.css";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { PageTitle } from "../../_components/ApiState";
import { apiRequest, errorMessage, organizerPath } from "../../_lib/api";

export default function OrganizationEdit() {
  const { organization, canEditSettings, reload } = useOrganizer();
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setIsSaving(true);
    try {
      await apiRequest(organizerPath(organization.id), {
        method: "PATCH",
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          displayName: String(form.get("displayName") ?? "").trim() || null,
          contactEmail: form.get("contactEmail") || null,
          websiteUrl: form.get("websiteUrl") || null,
          description: form.get("description") || null,
        }),
      });
      reload();
      router.push("/organizer/settings");
    } catch (error) {
      setError(errorMessage(error));
      setIsSaving(false);
    }
  }

  if (!canEditSettings) return <SystemState status={403} loginHref="/organizer/login?returnTo=%2Forganizer%2Fsettings%2Fedit" />;
  return (
    <div className="space-y-6">
      <PageTitle title="設定" description="組織情報とメンバーを管理します" />
      <form method="post" onSubmit={save} className={styles.panel + " space-y-5"}>
        <div><h2>組織情報を編集</h2><p className={styles.muted}>参加者に表示される主催者情報です。</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AccountField name="name" label="組織名" maxLength={100} defaultValue={organization.name} required />
          <AccountField name="displayName" label="表示名" maxLength={100} defaultValue={organization.displayName ?? ""} />
          <AccountField name="contactEmail" label="連絡先メール" type="email" maxLength={254} defaultValue={organization.contactEmail ?? ""} />
          <AccountField name="websiteUrl" label="Webサイト" type="url" maxLength={2000} defaultValue={organization.websiteUrl ?? ""} />
        </div>
        <label className={styles.fieldLabel}>組織紹介
          <textarea name="description" rows={4} className={styles.fieldControl + " block"} maxLength={3000} defaultValue={organization.description ?? ""} />
        </label>
        {error && <p role="alert" className={styles.formError}>{error}</p>}
        <div className={styles.actions}>
          <Link href="/organizer/settings" className={styles.secondary}>キャンセル</Link>
          <button type="submit" className={styles.primary} disabled={isSaving}>{isSaving ? "保存中…" : "変更を保存"}</button>
        </div>
      </form>
    </div>
  );
}
