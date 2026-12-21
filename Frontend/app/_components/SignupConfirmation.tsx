import styles from "./alignment.module.css";

export function SignupProgress({ confirming }: { confirming: boolean }) {
  return (
    <ol className={styles.signupProgress} aria-label="新規登録の手順" data-confirming={confirming || undefined}>
      <li aria-current={!confirming ? "step" : undefined} data-complete={confirming || undefined}>
        <span aria-hidden="true">{confirming ? "✓" : "1"}</span>基本情報
      </li>
      <li aria-current={confirming ? "step" : undefined}>
        <span aria-hidden="true">2</span>確認
      </li>
    </ol>
  );
}

export default function SignupConfirmation({ displayName, email }: { displayName: string; email: string }) {
  return (
    <dl className={styles.signupSummary}>
      <div><dt>表示名</dt><dd>{displayName}</dd></div>
      <div><dt>メールアドレス</dt><dd>{email}</dd></div>
      <div><dt>パスワード</dt><dd aria-label="入力済み">••••••••</dd></div>
    </dl>
  );
}
