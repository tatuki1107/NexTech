"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, errorMessage } from "@/app/_lib/api";
import AccountLayout, { accountPaths } from "./AccountLayout";
import type { AccountRole } from "./AccountLayout";
import AccountField from "./AccountField";
import AlignmentResult from "./AlignmentResult";
import styles from "./alignment.module.css";

export default function PasswordReset({ role, update: isUpdate = false }: { role: AccountRole; update?: boolean }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [complete, setComplete] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const token = () => new URLSearchParams(window.location.hash.slice(1)).get("token");
  const login = accountPaths[role].login;
  const update = accountPaths[role].reset + "/update";

  async function requestReset(address: string) {
    if (lock.current) return;
    lock.current = true;
    setError("");
    setIsSubmitting(true);
    try {
      await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email: address, role }),
      });
      setSentTo(address);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirm")) {
      setError("確認用パスワードが一致しません。");
      return;
    }
    const value = token();
    if (!value) {
      setError("再設定リンクをメールから開いてください。");
      return;
    }
    lock.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      await apiRequest("/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: value, password: form.get("password") }),
      });
      history.replaceState(null, "", update);
      setComplete(true);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  }

  function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestReset(email);
  }

  return (
    <AccountLayout role={role}>
      {complete ? (
        <AlignmentResult title="変更が完了しました" description="新しいパスワードを設定しました。">
          <Link className={styles.primary} href={login}>ログインする</Link>
          <p className={styles.security}>入力情報は安全に保護されます</p>
        </AlignmentResult>
      ) : sentTo && !isUpdate ? (
        <AlignmentResult icon="mail" title="メールをご確認ください">
          <div className={styles.info}>
            <strong>{sentTo}</strong>
            <p>該当するアカウントがある場合、パスワード再設定用のリンクが届きます。</p>
          </div>
          {error && <p className={styles.formError} role="alert">{error}</p>}
          <Link className={styles.primary} href={login}>ログインに戻る</Link>
          <button className={styles.secondary} type="button" disabled={isSubmitting}
            onClick={() => { setSentTo(""); setError(""); }}>メールアドレスを修正</button>
          <button className={styles.centerLink} type="button" disabled={isSubmitting}
            onClick={() => void requestReset(sentTo)}>{isSubmitting ? "送信中…" : "再設定メールを再送"}</button>
        </AlignmentResult>
      ) : (
        <form className={styles.stack} method="post" onSubmit={isUpdate ? changePassword : handleRequest}>
          <noscript>パスワード再設定にはJavaScriptが必要です。</noscript>
          {role !== "participant" && <Link href={login} className={styles.centerLink}>ログインに戻る</Link>}
          {role !== "participant" && <p className={styles.badge}>{role === "organizer" ? "主催者向け" : "管理者専用"}</p>}
          <div>
            <h1 className={styles.accountTitle}>{isUpdate ? "新しいパスワード" : "パスワードを再設定"}</h1>
            <p className={styles.muted}>{isUpdate ? "8文字以上で設定してください。" : "登録したメールアドレスを入力してください。"}</p>
          </div>
          {isUpdate ? (
            <>
              <AccountField label="新しいパスワード" name="password" type="password" placeholder="パスワードを入力" autoComplete="new-password" minLength={8} maxLength={200} required />
              <AccountField label="新しいパスワード（確認）" name="confirm" type="password" placeholder="もう一度入力" autoComplete="new-password" minLength={8} maxLength={200} required />
            </>
          ) : (
            <AccountField label="メールアドレス" name="email" type="email" placeholder="メールアドレスを入力"
              autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
          )}
          {error && <p className={styles.formError} role="alert">{error}</p>}
          <button type="submit" className={styles.primary} disabled={isSubmitting}>
            {isSubmitting ? "処理中…" : isUpdate ? "パスワードを変更" : "再設定メールを送信"}
          </button>
          <p className={role === "participant" ? styles.security : styles.info}>
            {role === "participant" || isUpdate ? "入力情報は安全に保護されます" : "メールが届かない場合は迷惑メールフォルダや登録アドレスをご確認ください。"}
          </p>
          {isUpdate ? <Link href={accountPaths[role].reset} className={styles.centerLink}>再設定メールをもう一度送る</Link>
            : role === "participant" && <Link href={login} className={styles.centerLink}>ログインに戻る</Link>}
        </form>
      )}
    </AccountLayout>
  );
}
