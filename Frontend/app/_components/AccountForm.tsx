"use client";

import Link from "next/link";
import GppGoodOutlined from "@mui/icons-material/GppGoodOutlined";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, broadcastSessionChange, errorMessage, safeReturnTo } from "@/app/_lib/api";
import { accountPaths } from "./AccountLayout";
import type { AccountRole } from "./AccountLayout";
import AccountField from "./AccountField";
import SignupConfirmation, { SignupProgress } from "./SignupConfirmation";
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
  const [step, setStep] = useState<"input" | "confirm">("input");
  const [draft, setDraft] = useState({ displayName: "", email: "", password: "" });
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const desktop = role !== "participant";
  const confirming = signup && step === "confirm";
  const title = confirming ? "入力内容の確認" : signup ? "新規登録" : labels[role];
  const paths = accountPaths[role];
  const query = returnTo ? "?" + new URLSearchParams({ returnTo }) : "";

  useEffect(() => {
    if (signup) heading.current?.focus();
  }, [step, signup]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setIsInvalidLogin(false);
    const form = new FormData(event.currentTarget);
    if (signup && !confirming) {
      const values = {
        displayName: String(form.get("displayName") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      };
      if (!values.displayName) {
        setError("表示名を入力してください。");
        return;
      }
      setDraft(values);
      setStep("confirm");
      return;
    }
    submitting.current = true;
    setIsSubmitting(true);
    try {
      await apiRequest(signup ? "/auth/signup" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(signup ? draft : {
          email: form.get("email"),
          password: form.get("password"),
          ...(desktop ? { remember: form.has("remember") } : {}),
        }),
      });
      broadcastSessionChange();
      if (signup) setDraft((current) => ({ ...current, password: "" }));
      const destination = returnTo ? safeReturnTo(returnTo) : paths.home;
      window.location.assign(signup
        ? "/signup/complete?" + new URLSearchParams({ returnTo: destination })
        : destination);
    } catch (error) {
      setError(errorMessage(error));
      setIsInvalidLogin(!signup && error instanceof ApiError && error.status === 401);
      setIsSubmitting(false);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form method="post" className={styles.stack} onSubmit={handleSubmit}>
      <noscript>ログイン・新規登録にはJavaScriptが必要です。</noscript>
      {desktop && <p className={styles.badge}>{role === "admin" ? "管理者専用" : "主催者向け"}</p>}
      <div>
        <h1 ref={heading} tabIndex={signup ? -1 : undefined} className={desktop ? styles.accountTitle : `${styles.mobileTitle} ${confirming ? styles.confirmationTitle : ""}`}>{title}</h1>
        <p className={styles.muted}>{confirming ? "内容をご確認のうえ、登録してください。" : desktop ? roleNotes[role] : signup ? "メールアドレスを使ってアカウントを作成" : "登録したメールアドレスでログイン"}</p>
      </div>
      {signup && <SignupProgress confirming={confirming} />}
      {error && <div className={styles.formError} role="alert">
        {isInvalidLogin && <strong>ログインできませんでした</strong>}
        <p>{isInvalidLogin ? "メールアドレスまたはパスワードをご確認ください。" : error}</p>
      </div>}
      {confirming ? (
        <SignupConfirmation displayName={draft.displayName} email={draft.email} />
      ) : (
        <>
          {signup && <AccountField label="表示名" name="displayName" placeholder="表示名を入力" maxLength={80} autoComplete="nickname" defaultValue={draft.displayName} required />}
          <AccountField label="メールアドレス" name="email" type="email" maxLength={254}
            autoComplete="username" defaultValue={signup ? draft.email : undefined} placeholder={desktop ? role + "@example.com" : "メールアドレスを入力"} required />
          <AccountField label="パスワード" name="password" type="password" minLength={signup ? 8 : 1} maxLength={200}
            autoComplete={signup ? "new-password" : "current-password"} defaultValue={signup ? draft.password : undefined} placeholder="パスワードを入力" required />
        </>
      )}
      {desktop && <label className={styles.check}><input name="remember" type="checkbox" />ログイン状態を保持する</label>}
      {!signup && <Link href={paths.reset} className={desktop ? styles.centerLink : styles.endLink}>パスワードを忘れた方</Link>}
      <button type="submit" className={styles.primary} disabled={isSubmitting}>
        {isSubmitting ? "処理中…" : confirming ? "登録する" : signup ? "確認画面へ" : role === "admin" ? "管理画面へログイン" : "ログイン"}
      </button>
      {confirming && <button type="button" className={styles.secondary} disabled={isSubmitting}
        onClick={() => { setError(""); setStep("input"); }}>入力内容を修正</button>}
      <p className={desktop ? styles.info : styles.security}>
        {!desktop && <GppGoodOutlined aria-hidden="true" />}
        {role === "admin" ? "操作内容は監査ログに記録されます" : role === "organizer" ? "主催者専用の安全なログイン画面です" : "入力情報は安全に保護されます"}
      </p>
      {!desktop && !confirming && (
        <div className={styles.authFooter}>
          <span>{signup ? "アカウントをお持ちの方" : "はじめてご利用の方"}</span>
          <Link href={(signup ? "/login" : "/signup") + query}>{signup ? "ログイン" : "新規登録"}</Link>
        </div>
      )}
    </form>
  );
}
