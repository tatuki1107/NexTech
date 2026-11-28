"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "@/app/_components/alignment.module.css";
import { useOrganizer } from "../../_components/OrganizerProvider";
import {
  ApiState,
  PageTitle,
  BUTTON,
  CONTROL,
} from "../../_components/ApiState";
import { useResource } from "../../_lib/use-resource";
import { apiRequest, organizerPath, errorMessage } from "../../_lib/api";
type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
};
type Settings = {
  registrationUpdates: boolean;
  eventReminders: boolean;
  recommendations: boolean;
};
export default function SettingsScreen() {
  const { organization, canEditSettings, canInviteMembers } = useOrganizer();
  const members = useResource<Member[]>(
    organizerPath(organization.id) + "/members",
  );
  const settings = useResource<Settings>("/me/notification-settings");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function toggle(key: keyof Settings) {
    if (!settings.data || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest("/me/notification-settings", {
        method: "PATCH",
        body: JSON.stringify({ [key]: !settings.data[key] }),
      });
      settings.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const roleLabels: Record<string, string> = {
    owner: "所有者",
    admin: "管理者",
    member: "メンバー",
    editor: "編集者",
    viewer: "閲覧者",
  };
  return (
    <div className="max-w-250 space-y-8">
      <PageTitle title="設定" description="組織情報とメンバーを管理します" />
      <section className={styles.panel + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>組織情報</h2>
          {canEditSettings && <Link href="/organizer/settings/edit" className={styles.secondary}>組織情報を編集</Link>}
        </div>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 break-all text-sm">
          <dt>組織名</dt><dd>{organization.name}</dd>
          <dt>表示名</dt><dd>{organization.displayName ?? organization.name}</dd>
          <dt>識別名</dt><dd>{organization.slug}</dd>
          <dt>連絡先メール</dt><dd>{organization.contactEmail ?? "未設定"}</dd>
          <dt>Webサイト</dt><dd>{organization.websiteUrl ?? "未設定"}</dd>
          <dt>組織紹介</dt><dd className="whitespace-pre-wrap">{organization.description ?? "未設定"}</dd>
        </dl>
      </section>
      {error && <p role="alert">{error}</p>}
      <section id="members" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-bold">メンバー</h2>
          {canInviteMembers && (
            <div className="flex flex-wrap gap-3">
              <Link href="/organizer/settings/invitations" className={styles.secondary}>招待管理</Link>
              <Link href="/organizer/settings/invite" className={BUTTON}>メンバーを招待</Link>
            </div>
          )}
        </div>
        {!members.data ? (
          <ApiState error={members.error} retry={members.reload} />
        ) : (
          <ul className="rounded-xl border border-ol-neutral-primary bg-white p-6">
            {members.data.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap justify-between gap-4 py-3"
              >
                <div>
                  {member.name}
                  <p className="text-xs">{member.email}</p>
                </div>
                <span>
                  {roleLabels[member.role] ?? member.role} /{" "}
                  {member.status === "active" ? "有効" : member.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">個人の通知設定</h2>
        <p>ログイン中のユーザーに適用され、参加者画面と共通です。</p>
        {!settings.data ? (
          <ApiState error={settings.error} retry={settings.reload} />
        ) : (
          <div className="space-y-4 rounded-xl border border-ol-neutral-primary bg-white p-6">
            {(
              [
                ["registrationUpdates", "申込・登録状態の更新"],
                ["eventReminders", "参加予定イベントのリマインド"],
                ["recommendations", "おすすめイベントの通知"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex justify-between gap-4">
                <span>{label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-label={label}
                  aria-checked={settings.data![key]}
                  disabled={busy}
                  onClick={() => void toggle(key)}
                  className={CONTROL}
                >
                  {settings.data![key] ? "有効" : "無効"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">セキュリティ</h2>
        <Link className={styles.secondary} href="/organizer/password-reset">パスワードを再設定</Link>
      </section>
    </div>
  );
}
