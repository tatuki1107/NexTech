"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, apiRequest, errorMessage } from "@/app/_lib/api";
import AccountLayout from "@/app/_components/AccountLayout";
import AlignmentResult from "@/app/_components/AlignmentResult";
import styles from "@/app/_components/alignment.module.css";

const STORAGE_KEY = "nextech-invitation";
const returnQuery = "?returnTo=%2Forganizer%2Finvitation";

export default function InvitationAccept() {
  const [loaded, setLoaded] = useState(false);
  const [email, setEmail] = useState<string>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [token, setToken] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const incoming = new URLSearchParams(window.location.hash.slice(1)).get("token");
    let storedToken = incoming ?? "";
    try {
      if (incoming) {
        sessionStorage.setItem(STORAGE_KEY, incoming);
        history.replaceState(null, "", "/organizer/invitation");
      }
      storedToken = incoming ?? sessionStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
      // The current URL still permits acceptance when storage is disabled.
    }
    apiRequest<{ data: { email: string } }>("/me", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setEmail(data.email); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof ApiError && error.status === 401))
          setError(errorMessage(error));
      })
      .finally(() => { if (!controller.signal.aborted) { setToken(storedToken); setLoaded(true); } });
    return () => controller.abort();
  }, []);

  async function accept() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    try {
      await apiRequest("/organizer-invitations/accept", { method: "POST", body: JSON.stringify({ token }) });
      setToken("");
      try { sessionStorage.removeItem(STORAGE_KEY); } catch {
        // The used invite is single-use on the server, even if storage is disabled.
      }
      setNotice("組織への参加が完了しました");
    } catch (error) {
      setError(errorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <AccountLayout role="organizer">
      {notice ? <AlignmentResult title={notice}><Link className={styles.primary} href="/organizer">主催者画面へ</Link></AlignmentResult> : (
        <div className={styles.stack}>
          <p className={styles.badge}>主催者向け</p>
          <h1 className={styles.accountTitle}>組織への招待</h1>
          {!loaded ? <p role="status">読み込み中…</p> : !token ? (
            <p role="alert" className={styles.formError}>招待メールからリンクを開いてください。</p>
          ) : email ? (
            <>
              <p className={styles.info}>招待されたメールアドレスで参加してください。<br />ログイン中：{email}</p>
              <button type="button" className={styles.primary} disabled={isSubmitting} onClick={() => void accept()}>
                {isSubmitting ? "参加処理中…" : "招待を承諾する"}
              </button>
              <Link className={styles.centerLink} href={"/organizer/login" + returnQuery}>別のアカウントでログイン</Link>
            </>
          ) : (
            <>
              <p className={styles.muted}>招待されたメールアドレスでログインしてください。</p>
              <Link className={styles.primary} href={"/organizer/login" + returnQuery}>ログイン</Link>
              <Link className={styles.secondary} href={"/signup" + returnQuery}>アカウントを作成する</Link>
            </>
          )}
          {error && <p role="alert" className={styles.formError}>{error}</p>}
        </div>
      )}
    </AccountLayout>
  );
}
