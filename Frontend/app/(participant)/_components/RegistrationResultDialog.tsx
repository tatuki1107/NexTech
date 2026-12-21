"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { RegistrationResult } from "../_lib/registration-result";
import styles from "./registration-result.module.css";

export function RegistrationResultDialog({ result, onClose }: { result: RegistrationResult; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus({ preventScroll: true });
  }, []);
  const waitlisted = result.status === "waitlisted";
  const cancelled = result.status === "cancelled";
  const rank = Number.isSafeInteger(result.waitlistPosition) && Number(result.waitlistPosition) > 0
    ? `現在${result.waitlistPosition}番目です。` : "順位はマイページで確認できます。";
  const destination = waitlisted ? "/mypage?view=waitlisted" : cancelled ? "/mypage?view=past" : "/mypage";
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="registration-result-title"
      aria-describedby="registration-result-event registration-result-description" onClose={onClose}>
      <h2 ref={heading} tabIndex={-1} id="registration-result-title">
        {cancelled ? "申込をキャンセルしました。" : waitlisted ? "キャンセル待ちを受け付けました。" : "参加申込が確定しました。"}
      </h2>
      <p id="registration-result-event" className={styles.eventTitle}>{result.eventTitle}</p>
      <p id="registration-result-description" className={styles.description}>
        {cancelled ? "このイベントへの申込はキャンセル済みです。" : waitlisted
          ? `${rank} 参加確定ではありません。申込状況はマイページで確認できます。`
          : "参加確定で申込済みです。開催日時や参加方法は、イベント詳細から確認できます。"}
      </p>
      <div className={styles.actions}>
        <Link className={styles.primary} href={destination} onNavigate={() => dialog.current?.close()}>マイページで確認</Link>
        <button className={styles.secondary} type="button" onClick={() => dialog.current?.close()}>イベント詳細へ</button>
      </div>
    </dialog>
  );
}
