
"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import type { ReactNode } from "react";
import { apiRequest, errorMessage } from "@/app/_lib/api";
import type { PageResult } from "@/app/_lib/api";
import flow from "@/app/_components/flow-table.module.css";
import { useAdminData } from "../_lib/use-admin-data";
import { formatDate, formatEventDateRange } from "../_lib/records";
import AdminDataState from "./AdminDataState";
import AdminPageHeader from "./AdminPageHeader";
import layout from "../admin.module.css";
import styles from "./event-reports.module.css";

type ReviewStatus = "pending" | "reviewing" | "reviewed";
type Report = {
  id: string; receiptNumber?: string; reason: keyof typeof reasons; details: string; status: ReviewStatus;
  createdAt: string; reporterReference: string | null; reviewNote: string | null; reviewedAt: string | null;
};
type EventRecord = { id: string; title: string; organizer: string; status: string; startAt: string; endAt: string; isPublic: boolean };
type ReportPage = { data: { event: EventRecord; reports: Report[] }; pagination: PageResult<Report>["pagination"] };
const reasons = {
  misleading: "イベント情報が実際と異なる", inappropriate: "不適切な内容・勧誘", safety: "安全上の懸念", other: "その他",
};
const statusLabels: Record<ReviewStatus, string> = { pending: "未対応", reviewing: "確認中", reviewed: "確認済み" };
const eventStatus: Record<string, string> = { published: "公開中", draft: "非公開", cancelled: "中止", ended: "終了" };

function Fields({ items }: { items: [string, ReactNode][] }) {
  return <dl className={styles.fields}>{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function ReportRecord({ report, path, onChanged }: { report: Report; path: string; onChanged: (notice: string) => void }) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const completed = report.status === "reviewed";

  async function update(status: "reviewing" | "reviewed", note?: string) {
    if (lock.current) return;
    lock.current = true;
    setIsBusy(true);
    setError("");
    try {
      await apiRequest(path + "/" + report.id, { method: "PATCH", body: JSON.stringify({ status, note }) });
      onChanged(status === "reviewed" ? "確認結果を記録しました。" : "確認を開始しました。");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsBusy(false);
    }
  }

  return (
    <>
      <section className={layout.card + " " + styles.reportCard}>
        <div className={layout.cardHeading + " " + styles.detailHeading}>
          <h2>通報内容</h2>
          {report.status === "pending" ? (
            <button type="button" className={flow.badge + " " + flow.unreviewed + " " + styles.statusAction}
              title="確認を開始" aria-label="未対応・確認を開始" disabled={isBusy} onClick={() => void update("reviewing")}>
              {statusLabels.pending}
            </button>
          ) : <span className={flow.badge + " " + flow[report.status]}>{statusLabels[report.status]}</span>}
        </div>
        <Fields items={[
          ["受付番号", report.receiptNumber ?? "RPT-" + report.id.toUpperCase()], ["受付日時（JST）", formatDate(report.createdAt)],
          ["通報者", report.reporterReference ? "参加者 No." + report.reporterReference : "退会済み"], ["通報理由", reasons[report.reason] ?? report.reason],
        ]} />
        <div className={styles.body}><p className={styles.note}>{report.details || "詳細の記入はありません。"}</p></div>
      </section>
      <section className={layout.card}>
        <div className={layout.cardHeading + " " + styles.cardHeading + " " + styles.recordHeading}><div><h2>対応記録</h2><p>対応メモは管理者の確認用です。</p></div></div>
        <div className={styles.body}>
          {completed ? (
            <div className={styles.form}>
              <p className={styles.note}>{report.reviewNote}</p>
              {report.reviewedAt && <small>確認日時 {formatDate(report.reviewedAt)}（JST）</small>}
            </div>
          ) : (
            <form method="post" className={styles.form} onSubmit={(event) => {
              event.preventDefault();
              const note = String(new FormData(event.currentTarget).get("note")).trim();
              if (!note) { setError("対応メモを入力してください。"); return; }
              void update("reviewed", note);
            }}>
              <label className={styles.field}><span className="sr-only">対応メモ</span>
                <textarea name="note" required maxLength={500} placeholder="確認結果や実施した対応を記録してください。" />
              </label>
              {error && <p className={flow.error} role="alert">{error}</p>}
              <div className={styles.actions}>
                <button type="submit" className={layout.primary} disabled={isBusy}>確認済みとして記録</button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}

export default function EventReportDetail({ eventId }: { eventId: string }) {
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const path = "/admin/event-reports/" + encodeURIComponent(eventId);
  const load = useCallback((signal: AbortSignal) => apiRequest<ReportPage>(
    path + "?" + new URLSearchParams({ page: String(page), perPage: "10" }), { signal }), [page, path]);
  const { result, reload } = useAdminData(load);

  return (
    <>
      <AdminPageHeader className={styles.pageHeader} title="通報詳細" description="参加者からの通報内容を確認し、対応を記録します。" />
      <div className={layout.content + " " + styles.detail}>
        <Link className={styles.back} href="/admin/reviews">← 要対応一覧に戻る</Link>
        {notice && <p className={flow.notice} role="status">{notice}</p>}
        {result.status === "ready" ? (
          <>
            <section className={layout.card + " " + styles.eventCard}>
              <div className={layout.cardHeading + " " + styles.detailHeading}>
                <h2>対象イベント</h2>
                {result.data.data.event.status === "published" && result.data.data.event.isPublic && <Link className={layout.button + " " + styles.publicLink} href={"/events/" + eventId}>公開ページを見る</Link>}
              </div>
              <Fields items={[
                ["イベント名", result.data.data.event.title], ["主催者", result.data.data.event.organizer],
                ["開催日時（JST）", formatEventDateRange(result.data.data.event.startAt, result.data.data.event.endAt)],
                ["公開状態", eventStatus[result.data.data.event.status] ?? result.data.data.event.status],
              ]} />
            </section>
            {result.data.data.reports.length === 0 && <AdminDataState message="このイベントの通報はありません。" />}
            {result.data.data.reports.map((report) => <ReportRecord key={report.id} report={report} path={path}
              onChanged={(message) => { setNotice(message); reload(); }} />)}
            {result.data.pagination.total > result.data.pagination.perPage && (
              <div className={styles.actions} role="group" aria-label="通報のページ">
                <button type="button" className={layout.button} disabled={page === 1} onClick={() => setPage(page - 1)}>前へ</button>
                <span>{page} ページ</span>
                <button type="button" className={layout.button} disabled={page * result.data.pagination.perPage >= result.data.pagination.total} onClick={() => setPage(page + 1)}>次へ</button>
              </div>
            )}
          </>
        ) : <AdminDataState message={result.status === "error" ? result.message : undefined} reload={reload} />}
      </div>
    </>
  );
}
