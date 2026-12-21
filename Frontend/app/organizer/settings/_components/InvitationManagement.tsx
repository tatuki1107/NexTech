"use client";

import { useRef, useState } from "react";
import EmailOutlined from "@mui/icons-material/EmailOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import ConfirmDialog from "../../event-management/_components/ConfirmDialog";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { ApiState, PageTitle } from "../../_components/ApiState";
import {
  apiRequest,
  errorMessage,
  formatDate,
  organizerPath,
} from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import SystemState from "@/app/_components/SystemState";
import flow from "@/app/_components/flow-table.module.css";
import styles from "./invitations.module.css";
import BackLink from "../../_components/BackLink";

const filters = [
  ["", "すべて"],
  ["pending", "招待中"],
  ["expired", "期限切れ"],
  ["accepted", "参加済み"],
  ["revoked", "取り消し済み"],
] as const;
type Status = Exclude<(typeof filters)[number][0], "">;
type Action = "resend" | "revoke";
type Invitation = {
  id: string;
  email: string;
  role: "editor" | "viewer";
  status: Status;
  sentAt: string;
  expiresAt: string;
};
const statusLabels: Record<Status, string> = {
  pending: "招待中",
  expired: "期限切れ",
  accepted: "参加済み",
  revoked: "取り消し済み",
};
const roleLabels = { editor: "編集者", viewer: "閲覧者" } as const;

function InvitationWorkspace({
  organizationId,
  resendId,
}: {
  organizationId: string;
  resendId?: string;
}) {
  const [filter, setFilter] = useState("");
  const [selection, setSelection] = useState<
    { id: string; action: Action } | undefined
  >(() => (resendId ? { id: resendId, action: "resend" } : undefined));
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const lock = useRef(false);
  const endpoint = organizerPath(organizationId) + "/invitations";
  const invitations = useResource<Invitation[]>(endpoint, true);
  const visible = invitations.data?.filter(
    (invite) => !filter || invite.status === filter,
  );
  const selected = invitations.data?.find(
    (invite) => invite.id === selection?.id,
  );
  const revoked = selection?.action === "revoke";
  const canOperate =
    selected?.status === "pending" ||
    (!revoked && selected?.status === "expired");

  function choose(id: string, action: Action) {
    setNotice("");
    setError("");
    setSelection({ id, action });
  }

  async function apply() {
    if (!selected || !selection || !canOperate || lock.current) return;
    lock.current = true;
    setIsBusy(true);
    setError("");
    try {
      await apiRequest(
        endpoint + "/" + selected.id + (revoked ? "" : "/resend"),
        {
          method: revoked ? "DELETE" : "POST",
        },
      );
      setSelection(undefined);
      setFilter("");
      setNotice(
        revoked ? "招待を取り消しました。" : "招待メールを再送しました。",
      );
      invitations.reload();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsBusy(false);
    }
  }

  return (
    <div className={styles.workspace}>
      <div className="space-y-4">
        <BackLink href="/organizer/settings" label="設定に戻る" />
        <PageTitle
          title="設定"
          description="組織情報とメンバーを管理します。"
        />
      </div>
      {notice && (
        <p className={flow.notice} role="status">
          {notice}
        </p>
      )}
      {selection && invitations.data && !canOperate && (
        <p className={flow.error} role="alert">
          この招待は現在操作できません。招待の状態をご確認ください。
        </p>
      )}
      <section className={styles.card}>
        <div className={styles.heading}>
          <h2>招待管理</h2>
          <p>送信した招待の状態や有効期限を確認できます。</p>
        </div>
        <div
          className={flow.filters + " " + styles.filters}
          role="group"
          aria-label="招待の状態"
        >
          {filters.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {!visible ? (
          <ApiState error={invitations.error} retry={invitations.reload} />
        ) : visible.length === 0 ? (
          <p className={styles.empty} role="status">
            この状態の招待はありません。
          </p>
        ) : (
          <div
            className={flow.tableScroll}
            tabIndex={0}
            role="region"
            aria-label="送信済みの招待"
          >
            <table className={styles.table}>
              <colgroup>
                <col />
                <col />
                <col />
                <col />
                <col />
                <col />
              </colgroup>
              <thead>
                <tr>
                  {[
                    "メールアドレス",
                    "権限",
                    "送信日時（JST）",
                    "有効期限（JST）",
                    "状態",
                    "操作",
                  ].map((label) => (
                    <th key={label} scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((invite) => (
                  <tr key={invite.id}>
                    <th scope="row">{invite.email}</th>
                    <td>{roleLabels[invite.role]}</td>
                    <td>{formatDate(invite.sentAt)}</td>
                    <td>
                      {invite.status === "revoked"
                        ? "—"
                        : formatDate(invite.expiresAt)}
                    </td>
                    <td>
                      <span
                        className={
                          flow.badge + " " + (flow[invite.status] ?? "")
                        }
                      >
                        {statusLabels[invite.status]}
                      </span>
                    </td>
                    <td>
                      {invite.status === "pending" ||
                      invite.status === "expired" ? (
                        <div className={styles.actions}>
                          <button
                            type="button"
                            aria-label={invite.email + " に再送"}
                            onClick={() => choose(invite.id, "resend")}
                            disabled={isBusy}
                          >
                            再送
                          </button>
                          {invite.status === "pending" && (
                            <button
                              type="button"
                              aria-label={invite.email + " の招待を取り消し"}
                              onClick={() => choose(invite.id, "revoke")}
                              disabled={isBusy}
                            >
                              取り消し
                            </button>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog
        isOpen={Boolean(canOperate)}
        className={styles.dialog}
        title={
          revoked ? "招待を取り消しますか？" : "招待メールを再送しますか？"
        }
        description={
          revoked
            ? "現在の招待リンクが無効になり、このリンクから組織に参加できなくなります。"
            : "新しい参加リンクを送信します。以前のリンクは使えなくなり、新しいリンクの有効期限は送信から7日間です。"
        }
        appearance={
          revoked
            ? {
                tone: "danger",
                icon: <WarningAmberOutlined aria-hidden="true" />,
              }
            : { tone: "brand", icon: <EmailOutlined aria-hidden="true" /> }
        }
        confirmLabel={
          isBusy ? "処理中…" : revoked ? "招待を取り消す" : "招待メールを再送"
        }
        cancelLabel="キャンセル"
        isBusy={isBusy}
        onConfirm={() => void apply()}
        onCancel={() => setSelection(undefined)}
      >
        {selected && (
          <div className={styles.recipient}>
            <strong>{selected.email}</strong>
            <p>権限 {roleLabels[selected.role]}</p>
          </div>
        )}
        {error && (
          <p className={flow.error} role="alert">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

export default function InvitationManagement({
  resendId,
}: {
  resendId?: string;
}) {
  const { organization, canInviteMembers } = useOrganizer();
  if (!canInviteMembers)
    return (
      <SystemState
        status={403}
        loginHref="/organizer/login?returnTo=%2Forganizer%2Fsettings%2Finvitations"
      />
    );
  return (
    <InvitationWorkspace
      key={organization.id}
      organizationId={organization.id}
      resendId={resendId}
    />
  );
}
