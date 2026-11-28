"use client";

import Link from "next/link";
import GppGoodOutlined from "@mui/icons-material/GppGoodOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import styles from "./alignment.module.css";

type Props = { status: 403; loginHref: string } | { status: 500; retry: () => void; fullscreen?: boolean };

export default function SystemState(props: Props) {
  const isForbidden = props.status === 403;
  const Icon = isForbidden ? GppGoodOutlined : WarningAmberOutlined;
  return (
    <section className={styles.systemState + (isForbidden || props.fullscreen ? " " + styles.fullSystemState : "")}>
      <div>
        <span className={isForbidden ? styles.resultIcon : styles.resultIcon + " " + styles.dangerIcon}><Icon aria-hidden="true" /></span>
        <p className={styles.code + (isForbidden ? "" : " " + styles.errorCode)}>{props.status}</p>
        <h1>{isForbidden ? "このページを表示する権限がありません" : "一時的なエラーが発生しました"}</h1>
        <p className={styles.muted}>{isForbidden
          ? "ログイン中のアカウントでは、この機能を利用できません。権限が必要な場合は管理者へお問い合わせください。"
          : "時間をおいてもう一度お試しください。解消しない場合はサポートへお問い合わせください。"}</p>
        <div className={styles.actions}>
          {isForbidden ? (
            <>
              <Link className={styles.secondary} href={props.loginHref}>別のアカウントでログイン</Link>
              <button type="button" className={styles.primary} onClick={() => {
                if (document.referrer.startsWith(window.location.origin + "/")) history.back();
                else window.location.assign("/");
              }}>前の画面へ戻る</button>
            </>
          ) : (
            <>
              <Link className={styles.secondary} href="/">トップへ戻る</Link>
              <button type="button" className={styles.primary} onClick={props.retry}>再読み込み</button>
            </>
          )}
        </div>
        <small>エラーコード：{isForbidden ? "FORBIDDEN" : "INTERNAL_ERROR"}</small>
      </div>
    </section>
  );
}
