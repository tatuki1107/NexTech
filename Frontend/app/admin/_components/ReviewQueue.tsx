"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import flow from "@/app/_components/flow-table.module.css";
import { apiRequest, errorMessage } from "@/app/_lib/api";
import AdminPageHeader from "./AdminPageHeader";
import AdminDataState from "./AdminDataState";
import { useAdminData } from "../_lib/use-admin-data";
import layout from "../admin.module.css";
import styles from "./event-reports.module.css";

type Item = { id: string; type: "event" | "organizer" | "report"; title: string; organizer: string; reason: string; started: boolean };
type Queue = { pending: number; inProgress: number; completedToday: number; items: Item[] };

export default function ReviewQueue() {
  const [reportsOnly, setReportsOnly] = useState(false);
  const load = useCallback(async (signal: AbortSignal) => {
    const suffix = reportsOnly ? "?reportsOnly=true" : "";
    return (await apiRequest<{ data: Queue }>("/admin/review-queue" + suffix, { signal })).data;
  }, [reportsOnly]);
  const { result, reload } = useAdminData(load);
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function start(item: Item) {
    if (busy || item.type === "report") return;
    setBusy(item.id);
    setError("");
    try {
      await apiRequest("/admin/review-starts", {
        method: "POST", body: JSON.stringify({ targetId: item.id, targetType: item.type }),
      });
      router.push(`/admin/${item.type === "event" ? "events" : "organizers"}/${item.id}`);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <AdminPageHeader className={styles.pageHeader} title="要対応" description="サービス全体の状態と対応履歴を管理します。" />
      <div className={layout.content + " " + styles.queue}>
        {result.status !== "ready" ? <AdminDataState message={result.status === "error" ? result.message : undefined} reload={reload} /> : (
          <>
            <dl className={layout.analyticsSummary + " " + styles.stats}>
              <div className={layout.card}><dt>未対応</dt><dd>{result.data.pending}</dd></div>
              <div className={layout.card}><dt>確認中</dt><dd>{result.data.inProgress}</dd></div>
              <div className={layout.card}><dt>本日完了</dt><dd>{result.data.completedToday}</dd></div>
            </dl>
            <section className={layout.card}>
              <div className={layout.cardHeading + " " + styles.cardHeading}>
                <div><h2>確認が必要な項目</h2><p>イベントの通報、情報更新、新規主催者などを確認します。</p></div>
              </div>
              <div className={flow.filters + " " + styles.queueFilters} role="group" aria-label="要対応項目の種類">
                <button aria-pressed={!reportsOnly} type="button" onClick={() => setReportsOnly(false)}>すべて</button>
                <button aria-pressed={reportsOnly} type="button" onClick={() => setReportsOnly(true)}>通報</button>
              </div>
              {error && <p role="alert">{error}</p>}
              {result.data.items.length === 0 ? <AdminDataState message="現在、確認が必要な項目はありません。" /> : (
                <div className={flow.tableScroll} tabIndex={0} role="region" aria-label="確認が必要な項目">
                  <table className={layout.table + " " + styles.queueTable}>
                    <colgroup><col /><col /><col /><col /><col /></colgroup>
                    <thead><tr><th scope="col">対象</th><th scope="col">主催者</th><th scope="col">理由</th><th scope="col">状態</th><th scope="col">操作</th></tr></thead>
                    <tbody>{result.data.items.map((item) => (
                      <tr key={item.type + item.id}>
                        <th scope="row">
                          {item.type === "report" ? item.title : (
                            <button className={styles.recordAction} type="button" disabled={!!busy}
                              title="対応する" aria-label={item.title + "に対応する"} onClick={() => void start(item)}>
                              {busy === item.id ? "処理中…" : item.title}
                            </button>
                          )}
                        </th>
                        <td>{item.organizer}</td><td>{item.reason}</td>
                        <td><span className={flow.badge + " " + (item.started ? flow.reviewing : flow.unreviewed)}>{item.started ? "確認中" : "未対応"}</span></td>
                        <td>{item.type === "report" ? (
                          <Link className={layout.button + " " + styles.rowAction} href={`/admin/event-reports/${item.id}`}>通報を見る</Link>
                        ) : <span className={styles.noAction}>—</span>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
