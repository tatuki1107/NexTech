import Link from "next/link";
import AlignmentResult from "@/app/_components/AlignmentResult";
import styles from "@/app/_components/alignment.module.css";
import AdminPageHeader from "./AdminPageHeader";

export type SuspensionReceipt = { id: string; actor: string };

export default function SuspensionResult({ eventId, result }: { eventId: string; result: SuspensionReceipt }) {
  const history = "/admin/history?" + new URLSearchParams({ targetType: "event", targetId: eventId });
  return (
    <>
      <AdminPageHeader title="対応完了" description="サービス全体の状態と対応履歴を管理します。" />
      <section className={styles.panel + " " + styles.centerPanel + " mb-6"}>
        <AlignmentResult title="イベントを公開停止しました" description="イベントの状態を「公開停止」に変更し、操作履歴へ記録しました。">
          <div className={styles.info}><p className="break-all">対応ID：{result.id}</p><p>実行者：{result.actor}</p></div>
          <div className={styles.actions}>
            <Link href={history} className={styles.secondary}>操作履歴を見る</Link>
            <Link href="/admin/reviews" className={styles.primary}>要対応一覧へ</Link>
          </div>
        </AlignmentResult>
      </section>
    </>
  );
}
