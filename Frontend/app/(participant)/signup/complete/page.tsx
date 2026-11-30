import Link from "next/link";
import GppGoodOutlined from "@mui/icons-material/GppGoodOutlined";
import type { AccountSearch } from "@/app/_lib/account-destination";
import { accountDestination } from "@/app/_lib/account-destination";
import AccountLayout from "@/app/_components/AccountLayout";
import AlignmentResult from "@/app/_components/AlignmentResult";
import styles from "@/app/_components/alignment.module.css";
import { RequireLogin } from "../../_components/RequireLogin";

export default async function SignupCompletePage({ searchParams }: { searchParams: AccountSearch }) {
  const destination = accountDestination((await searchParams).returnTo, "participant");
  return (
    <AccountLayout role="participant">
      <RequireLogin>
        <AlignmentResult title="登録が完了しました">
          <p className={styles.info}>アカウントの作成が完了しました。</p>
          {destination !== "/mypage" && <Link className={styles.primary} href={destination}>元のページに戻る</Link>}
          <Link className={destination === "/mypage" ? styles.primary : styles.secondary} href="/">イベントを探す</Link>
          <Link className={styles.secondary} href="/settings">プロフィールを設定する</Link>
          <p className={styles.security}><GppGoodOutlined aria-hidden="true" />入力情報は安全に保護されます</p>
          <p className={styles.security}>ご登録ありがとうございます</p>
        </AlignmentResult>
      </RequireLogin>
    </AccountLayout>
  );
}
