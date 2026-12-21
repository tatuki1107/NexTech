"use client";

import Link from "next/link";
import { useState } from "react";

import Avatar from "../../_components/Avatar";
import { ApiState, PageTitle } from "../../_components/ApiState";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { organizerPath } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";
import MemberMenu from "./MemberMenu";
import ToggleSwitch from "./ToggleSwitch";
import InviteMemberDialog from "./InviteMemberDialog";

type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
};

const ROLE_LABELS: Record<string, string> = {
  owner: "所有者",
  admin: "管理者",
  member: "メンバー",
  editor: "編集者",
  viewer: "閲覧者",
};

const STATUS_LABELS: Record<string, string> = {
  active: "有効",
  invited: "招待中",
};

// 主催者向けの通知はBackendに未実装のため、画面内でのみ切り替える(保存はしない)
const ORGANIZER_NOTIFICATIONS = [
  {
    id: "new-request",
    title: "新しい申込",
    description: "申込が入ったときに通知",
    isEnabled: true,
  },
  {
    id: "waitlist-change",
    title: "キャンセル・待機順位の変更",
    description: "対応が必要な状態変更を通知",
    isEnabled: true,
  },
  {
    id: "weekly-report",
    title: "週次レポート",
    description: "毎週月曜にサマリーを配信",
    isEnabled: true,
  },
];

const CARD = "rounded-xl border border-ol-neutral-primary bg-white p-6";
const OUTLINE_BUTTON =
  "flex h-12 items-center rounded-xl border-2 border-fg-brand-primary bg-white px-6 text-sm font-bold text-fg-brand-primary";
const PRIMARY_BUTTON =
  "flex h-12 items-center gap-2 rounded-xl bg-fg-brand-primary px-6 text-sm font-bold text-fg-inverse-primary";

function PreparingBadge() {
  return (
    <span className="rounded-full bg-bg-neutral-primary px-2 py-0.5 text-xs font-bold text-fg-neutral-secondary">
      準備中
    </span>
  );
}

export default function SettingsScreen() {
  const { organization, canEditSettings, canInviteMembers } = useOrganizer();
  const members = useResource<Member[]>(
    organizerPath(organization.id) + "/members",
  );
  const displayName = organization.displayName ?? organization.name;

  const [notifications, setNotifications] = useState(ORGANIZER_NOTIFICATIONS);
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const handleToggleNotification = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isEnabled: !item.isEnabled } : item,
      ),
    );
  };

  return (
    <div className="space-y-10">
      <PageTitle
        title="設定"
        description="組織情報・メンバー・通知を管理します"
      />

      {/* 組織情報 */}
      <section aria-label="組織情報" className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-6">
            <Avatar
              name={organization.name}
              shape="square"
              sizeClassName="h-22 w-22 text-4xl"
              fallbackClassName="bg-bg-accent-blue text-fg-brand-primary"
            />
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-fg-neutral-primary">
                {organization.name}
              </h2>
              {displayName !== organization.name && (
                <p className="text-sm text-fg-neutral-secondary">
                  {displayName}
                </p>
              )}
              <p className="text-xs text-fg-neutral-secondary">
                識別名：{organization.slug}
              </p>
            </div>
          </div>
          {canEditSettings && (
            <Link href="/organizer/settings/edit" className={OUTLINE_BUTTON}>
              組織情報を編集
            </Link>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-[max-content_1fr] gap-x-8 gap-y-3 break-all text-sm">
          <dt className="font-bold text-fg-neutral-primary">連絡先メール</dt>
          <dd>{organization.contactEmail ?? "未設定"}</dd>
          <dt className="font-bold text-fg-neutral-primary">Webサイト</dt>
          <dd>
            {organization.websiteUrl ? (
              <a
                href={organization.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fg-brand-primary underline-offset-4 hover:underline"
              >
                {organization.websiteUrl}
              </a>
            ) : (
              "未設定"
            )}
          </dd>
          <dt className="font-bold text-fg-neutral-primary">組織紹介</dt>
          <dd className="whitespace-pre-wrap">
            {organization.description ?? "未設定"}
          </dd>
        </dl>
      </section>

      {/* メンバー */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-fg-neutral-primary">
            メンバー
          </h2>
          {canInviteMembers && (
            <div className="flex flex-wrap gap-3">
              <Link
                href="/organizer/settings/invitations"
                className={OUTLINE_BUTTON}
              >
                招待管理
              </Link>
              <button
                type="button"
                onClick={() => setIsInviteOpen(true)}
                className={PRIMARY_BUTTON}
              >
                <span aria-hidden="true">＋</span>
                メンバーを招待
              </button>
            </div>
          )}
        </div>
        {!members.data ? (
          <ApiState error={members.error} retry={members.reload} />
        ) : (
          <ul className="rounded-xl border border-ol-neutral-primary bg-white">
            {members.data.map((member) => (
              <li
                key={member.id}
                className="grid grid-cols-[1fr_8rem_6rem_2.5rem] items-center gap-4 border-t border-ol-neutral-primary px-5 py-4 first:border-t-0"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar
                    name={member.name}
                    shape="circle"
                    sizeClassName="h-12 w-12 text-base"
                    fallbackClassName="bg-bg-neutral-primary text-fg-neutral-secondary"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-fg-neutral-primary">
                      {member.name}
                    </p>
                    <p className="mt-1 truncate text-xs text-fg-neutral-secondary">
                      {member.email}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-fg-neutral-primary">
                  {ROLE_LABELS[member.role] ?? member.role}
                </p>
                <p
                  className={`text-sm font-bold ${
                    member.status === "active"
                      ? "text-fg-accent-green"
                      : "text-fg-neutral-secondary"
                  }`}
                >
                  {STATUS_LABELS[member.status] ?? member.status}
                </p>
                <MemberMenu memberName={member.name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        {/* 通知設定 */}
        {/* 通知設定 */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-xl font-bold text-fg-neutral-primary">
              通知設定
            </h2>
            <p className="text-xs text-fg-neutral-secondary">
              ※ 設定の保存は準備中です
            </p>
          </div>
          <ul className={`${CARD} space-y-5`}>
            {notifications.map((item) => {
              const titleId = `notification-${item.id}-title`;
              const descriptionId = `notification-${item.id}-description`;
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-6"
                >
                  <div>
                    <p
                      id={titleId}
                      className="text-base font-bold text-fg-neutral-primary"
                    >
                      {item.title}
                    </p>
                    <p
                      id={descriptionId}
                      className="mt-1 text-xs text-fg-neutral-secondary"
                    >
                      {item.description}
                    </p>
                  </div>
                  <ToggleSwitch
                    isOn={item.isEnabled}
                    labelledBy={titleId}
                    describedBy={descriptionId}
                    onToggle={() => handleToggleNotification(item.id)}
                  />
                </li>
              );
            })}
          </ul>
        </section>

        {/* セキュリティ */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-fg-neutral-primary">
            セキュリティ
          </h2>
          <ul className={`${CARD} space-y-5`}>
            <li>
              <Link
                href="/organizer/password-reset"
                className="text-sm font-bold text-fg-brand-primary underline-offset-4 hover:underline"
              >
                パスワードを再設定
              </Link>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="text-sm font-bold text-fg-neutral-primary">
                二段階認証
              </span>
              <PreparingBadge />
            </li>
          </ul>
        </section>
      </div>
      {isInviteOpen && (
        <InviteMemberDialog
          onClose={() => setIsInviteOpen(false)}
          onSent={() => members.reload()}
        />
      )}
    </div>
  );
}
