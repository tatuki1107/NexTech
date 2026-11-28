"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import AccountField from "@/app/_components/AccountField";
import AlignmentResult from "@/app/_components/AlignmentResult";
import SystemState from "@/app/_components/SystemState";
import styles from "@/app/_components/alignment.module.css";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { PageTitle } from "../../_components/ApiState";
import { apiRequest, errorMessage, formatDate, organizerPath } from "../../_lib/api";

type Invite = { id: string; email: string; role: "editor" | "viewer"; expiresAt: string };

export default function InviteMember() {
  const { organization, canInviteMembers } = useOrganizer();
  const [sent, setSent] = useState<Invite>();
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const lock = useRef(false);
  const settings = "/organizer/settings#members";

  async function send(email: string, role: string) {
    if (lock.current) return;
    lock.current = true;
    setError("");
    setIsSending(true);
    try {
      const result = await apiRequest<{ data: Invite }>(organizerPath(organization.id) + "/invitations", {
        method: "POST", body: JSON.stringify({ email, role }),
      });
      setSent(result.data);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsSending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(String(form.get("email") ?? ""), String(form.get("role") ?? ""));
  }

  if (!canInviteMembers) return <SystemState status={403} loginHref="/organizer/login?returnTo=%2Forganizer%2Fsettings%2Finvite" />;
  return (
    <div className="space-y-6">
      <PageTitle title="設定" description="組織情報とメンバーを管理します" />
      <section className={styles.panel + (sent ? " " + styles.centerPanel : "")}>
        {sent ? (
          <AlignmentResult icon="mail" title="招待メールを送信しました" description={sent.email + " に招待リンクを送信しました。"}>
            <div className={styles.info}><p>権限：{sent.role === "editor" ? "編集者" : "閲覧者"}</p><p>有効期限：{formatDate(sent.expiresAt)}（JST）</p></div>
            {error && <p role="alert" className={styles.formError}>{error}</p>}
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={() => void send(sent.email, sent.role)}
                disabled={isSending}>{isSending ? "送信中…" : "招待を再送"}</button>
              <Link className={styles.primary} href={settings}>メンバー一覧へ</Link>
            </div>
          </AlignmentResult>
        ) : (
          <form method="post" onSubmit={submit} className={styles.stack}>
            <div><h2>メンバーを招待</h2><p className={styles.muted}>組織のイベント管理に参加するメンバーを招待します。</p></div>
            <AccountField label="メールアドレス" name="email" type="email" placeholder="member@example.com" maxLength={254} required />
            <label className={styles.fieldLabel}>権限
              <select name="role" className={styles.fieldControl + " block"} defaultValue="editor">
                <option value="editor">編集者 — イベントの作成・編集</option>
                <option value="viewer">閲覧者 — 閲覧のみ</option>
              </select>
            </label>
            <p className={styles.info}>招待されたメンバーには、参加用リンクをメールで送信します。</p>
            {error && <p role="alert" className={styles.formError}>{error}</p>}
            <div className={styles.actions}>
              <Link className={styles.secondary} href={settings}>キャンセル</Link>
              <button className={styles.primary} type="submit" disabled={isSending}>{isSending ? "送信中…" : "招待を送信"}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
