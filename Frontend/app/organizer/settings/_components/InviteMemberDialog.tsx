"use client";

import Link from "next/link";
import MailOutlined from "@mui/icons-material/MailOutlined";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { useOrganizer } from "../../_components/OrganizerProvider";
import SelectField from "../../_components/SelectField";
import {
  apiRequest,
  errorMessage,
  formatDate,
  organizerPath,
} from "../../_lib/api";

type Invite = {
  id: string;
  email: string;
  role: "editor" | "viewer";
  expiresAt: string;
};

const ROLE_LABELS: Record<Invite["role"], string> = {
  editor: "編集者",
  viewer: "閲覧者",
};

const OUTLINE_BUTTON =
  "flex h-12 items-center justify-center rounded-xl border-2 border-fg-neutral-secondary bg-white px-6 text-base font-bold text-fg-neutral-secondary";
const PRIMARY_BUTTON =
  "flex h-12 items-center justify-center rounded-xl bg-fg-brand-primary px-6 text-base font-bold text-fg-inverse-primary disabled:opacity-50";

type InviteMemberDialogProps = {
  onClose: () => void;
  onSent: () => void;
};

export default function InviteMemberDialog({
  onClose,
  onSent,
}: InviteMemberDialogProps) {
  const { organization } = useOrganizer();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [sent, setSent] = useState<Invite>();
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const lock = useRef(false);

  // 表示されたときに開く。Escキーとフォーカス制御はブラウザ標準の<dialog>に任せる
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function send(email: string, role: string) {
    if (lock.current) return;
    lock.current = true;
    setError("");
    setIsSending(true);
    try {
      const result = await apiRequest<{ data: Invite }>(
        organizerPath(organization.id) + "/invitations",
        { method: "POST", body: JSON.stringify({ email, role }) },
      );
      setSent(result.data);
      onSent();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setIsSending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(String(form.get("email") ?? ""), String(form.get("role") ?? ""));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        // 送信中に閉じると、結果が分からなくなるため閉じない
        if (!isSending) onClose();
      }}
      className="m-auto w-full max-w-lg rounded-xl p-6 backdrop:bg-black/40"
    >
      {sent ? (
        <div className="space-y-4 text-center">
          <MailOutlined
            aria-hidden="true"
            className="text-fg-brand-primary"
            fontSize="large"
          />
          <h2
            id={titleId}
            className="text-lg font-bold text-fg-neutral-primary"
          >
            招待メールを送信しました
          </h2>
          <p className="break-all text-sm text-fg-neutral-secondary">
            {sent.email} に招待リンクを送信しました。
          </p>
          <div className="rounded-xl bg-bg-neutral-primary p-4 text-left text-sm text-fg-neutral-primary">
            <p>権限：{ROLE_LABELS[sent.role]}</p>
            <p className="mt-1">
              有効期限：{formatDate(sent.expiresAt)}（日本時間）
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <Link
              href="/organizer/settings/invitations"
              className={OUTLINE_BUTTON}
            >
              招待管理へ
            </Link>
            <button type="button" onClick={onClose} className={PRIMARY_BUTTON}>
              閉じる
            </button>
          </div>
        </div>
      ) : (
        <form method="post" onSubmit={submit} className="space-y-5">
          <div>
            <h2
              id={titleId}
              className="text-lg font-bold text-fg-neutral-primary"
            >
              メンバーを招待
            </h2>
            <p className="mt-2 text-sm text-fg-neutral-secondary">
              組織のイベント管理に参加するメンバーを招待します。
            </p>
          </div>

          <label className="block space-y-2">
            <span className="text-sm font-bold text-fg-neutral-primary">
              メールアドレス
            </span>
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="off"
              placeholder="member@example.com"
              className="h-12 w-full rounded-xl border border-ol-neutral-primary bg-white px-4 text-base text-fg-neutral-primary placeholder:text-fg-neutral-secondary focus:outline-2 focus:outline-fg-brand-primary"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-bold text-fg-neutral-primary">
              権限
            </span>
            <SelectField name="role" defaultValue="editor" aria-label="権限">
              <option value="editor">編集者 — イベントの作成・編集</option>
              <option value="viewer">閲覧者 — 閲覧のみ</option>
            </SelectField>
          </label>

          <p className="text-xs text-fg-neutral-secondary">
            招待されたメンバーには、参加用のリンクをメールで送信します。
          </p>

          {error && (
            <p role="alert" className="text-sm text-fg-warning-primary">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className={OUTLINE_BUTTON}
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSending}
              className={PRIMARY_BUTTON}
            >
              {isSending ? "送信中…" : "招待を送信"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
