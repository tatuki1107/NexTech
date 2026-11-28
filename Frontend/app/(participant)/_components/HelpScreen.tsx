"use client";

import Link from "next/link";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import { useState } from "react";
import styles from "./participant-extras.module.css";

const questions = [
  { title: "イベントへの申し込みについて", answer: "イベント詳細を開いて「参加を申し込む」を選択してください。申し込みの状況はマイページで確認できます。", href: "/" , link: "イベントを探す" },
  { title: "キャンセル・キャンセル待ち", answer: "マイページで申し込み済みのイベントを確認できます。キャンセル待ちの順番や結果もマイページに表示されます。", href: "/mypage", link: "マイページへ" },
  { title: "アカウント・ログイン", answer: "登録済みのメールアドレスでログインできます。パスワードを忘れた場合は、再設定ページをご利用ください。", href: "/password-reset", link: "パスワードを再設定" },
  { title: "主催者への連絡方法", answer: "イベント詳細に記載されている主催者情報と連絡方法をご確認ください。", href: "/", link: "イベントを探す" },
];

export default function HelpScreen({ supportUrl }: { supportUrl: string | null }) {
  const [search, setSearch] = useState("");
  const matching = questions.filter(({ title, answer }) => (title + answer).includes(search.trim()));
  return (
    <section className={styles.settingsSurface}>
      <h1>ヘルプ・お問い合わせ</h1>
      <section className={styles.section}>
        <label htmlFor="question-search"><strong>質問を検索</strong></label>
        <input id="question-search" type="search" className={styles.searchInput} placeholder="キーワードを入力"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </section>
      <section className={styles.section}>
        <h2>よくある質問</h2>
        {matching.length === 0 ? <p role="status">該当する質問が見つかりません。</p> : (
          <div className={styles.menu}>{matching.map((question) => (
            <details key={question.title}>
              <summary>{question.title}<ChevronRightOutlined aria-hidden="true" /></summary>
              <p>{question.answer} <Link className={styles.blue} href={question.href}>{question.link}</Link></p>
            </details>
          ))}</div>
        )}
      </section>
      <section className={styles.section}>
        <div className={styles.notice}>
          <h2>解決しない場合</h2>
          <p>{supportUrl ? "お問い合わせフォームからご連絡ください。" : "お問い合わせフォームは準備中です。"}</p>
        </div>
        {supportUrl && <a className={styles.outlineButton} href={supportUrl}>お問い合わせフォームへ</a>}
      </section>
    </section>
  );
}
