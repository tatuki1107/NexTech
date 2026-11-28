"use client";

import Link from "next/link";
import GppGoodOutlined from "@mui/icons-material/GppGoodOutlined";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, broadcastSessionChange, errorMessage, safeReturnTo } from "@/app/_lib/api";
import { accountPaths } from "./AccountLayout";
import type { AccountRole } from "./AccountLayout";
import AccountField from "./AccountField";
import styles from "./alignment.module.css";

type Props = { role: AccountRole; signup?: boolean; returnTo?: string };
const labels = { participant: "ログイン", organizer: "主催者ログイン", admin: "管理者ログイン" };
const roleNotes = {
  organizer: "登録済みの主催者アカウントでログインしてください。",
  admin: "認可済みの運営アカウントでログインしてください。",
};

export default function AccountForm({ role, signup = false, returnTo }: Props) {
  const [error, setError] = useState("");
  const [isInvalidLogin, setIsInvalidLogin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const desktop = role !== "participant";
  const title = signup ? "新規登録" : labels[role];
  const paths = accountPaths[role];
  const query = returnTo ? "?" + new URLSearchParams({ returnTo }) : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsInvalidLogin(false);
    setIsSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(signup ? "/auth/signup" : "/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          ...(signup ? { displayName: form.get("displayName") } : {}),
          ...(desktop ? { remember: form.has("remember") } : {}),
        }),
      });
      broadcastSessionChange();
      const destination = returnTo ? safeReturnTo(returnTo) : paths.home;
      window.location.assign(signup
        ? "/signup/complete?" + new URLSearchParams({ returnTo: destination })
        : destination);
    } catch (error) {
      setError(errorMessage(error));
      setIsInvalidLogin(error instanceof ApiError && error.status === 401);
      setIsSubmitting(false);
    }
  }

  return (
    <form method="post" className={styles.stack} onSubmit={handleSubmit}>
      <noscript>ログイン・新規登録にはJavaScriptが必要です。</noscript>
      {desktop && <p className={styles.badge}>{role === "admin" ? "管理者専用" : "主催者向け"}</p>}
      <div>
        <h1 className={desktop ? styles.accountTitle : styles.mobileTitle}>{title}</h1>
        <p className={styles.muted}>{desktop ? roleNotes[role] : signup ? "メールアドレスを使ってアカウントを作成" : "登録したメールアドレスでログイン"}</p>
      </div>
      {error && <div className={styles.formError} role="alert">
        {isInvalidLogin && <strong>ログインできませんでした</strong>}
        <p>{isInvalidLogin ? "メールアドレスまたはパスワードをご確認ください。" : error}</p>
      </div>}
      {signup && <AccountField label="表示名" name="displayName" placeholder="表示名を入力" maxLength={80} autoComplete="nickname" required />}
      <AccountField label="メールアドレス" name="email" type="email" maxLength={254}
        autoComplete="username" placeholder={desktop ? role + "@example.com" : "メールアドレスを入力"} required />
      <AccountField label="パスワード" name="password" type="password" minLength={signup ? 8 : 1} maxLength={200}
        autoComplete={signup ? "new-password" : "current-password"} placeholder="パスワードを入力" required />
      {desktop && <label className={styles.check}><input name="remember" type="checkbox" />ログイン状態を保持する</label>}
      {!signup && <Link href={paths.reset} className={desktop ? styles.centerLink : styles.endLink}>パスワードを忘れた方</Link>}
      <button type="submit" className={styles.primary} disabled={isSubmitting}>
        {isSubmitting ? "処理中…" : role === "admin" ? "管理画面へログイン" : signup ? "新規登録" : "ログイン"}
      </button>
      <p className={desktop ? styles.info : styles.security}>
        {!desktop && <GppGoodOutlined aria-hidden="true" />}
        {role === "admin" ? "操作内容は監査ログに記録されます" : role === "organizer" ? "主催者専用の安全なログイン画面です" : "入力情報は安全に保護されます"}
      </p>
      {!desktop && (
        <div className={styles.authFooter}>
          <span>{signup ? "アカウントをお持ちの方" : "はじめてご利用の方"}</span>
          <Link href={(signup ? "/login" : "/signup") + query}>{signup ? "ログイン" : "新規登録"}</Link>
        </div>
      )}
    </form>
  );
}
