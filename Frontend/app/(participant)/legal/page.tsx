import Link from "next/link";
import { ParticipantShell } from "../_components/ParticipantShell";
import styles from "../_components/participant-extras.module.css";

export default async function LegalPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab;
  const privacy = tab === "privacy";
  const organizer = tab === "organizer";
  const updated = process.env.NEXTECH_LEGAL_UPDATED;
  const content = organizer ? process.env.NEXTECH_ORGANIZER_TERMS_TEXT : privacy ? process.env.NEXTECH_PRIVACY_TEXT : process.env.NEXTECH_TERMS_TEXT;
  const url = organizer ? process.env.NEXTECH_ORGANIZER_TERMS_URL : privacy ? process.env.NEXTECH_PRIVACY_URL : process.env.NEXTECH_TERMS_URL;
  return (
    <ParticipantShell active="mypage" showBack>
      <section className={styles.settingsSurface}>
        <h1>利用規約・プライバシー</h1>
        <nav className={styles.tabs} aria-label="規約の表示切り替え">
          <Link href="/legal" className={privacy ? styles.outlineButton : styles.primaryButton} aria-current={privacy ? undefined : "page"}>利用規約</Link>
          <Link href="/legal?tab=privacy" className={privacy ? styles.primaryButton : styles.outlineButton} aria-current={privacy ? "page" : undefined}>プライバシー</Link>
        </nav>
        <section className={styles.section}>
          <h2>{organizer ? "主催者向け利用規約" : privacy ? "プライバシーポリシー" : "利用規約"}</h2>
          {updated && <p>最終更新日：{updated}</p>}
          {content ? <div className={styles.legalCopy}>{content}</div> : <p>{url ? "全文は下のリンクからご確認ください。" : "公開用の文面を準備しています。"}</p>}
          {url && /^https:\/\//.test(url) && <a href={url} className={styles.outlineButton}>{privacy ? "ポリシー全文を見る" : "規約全文をダウンロード"}</a>}
        </section>
      </section>
    </ParticipantShell>
  );
}
