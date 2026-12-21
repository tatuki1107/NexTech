"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useParticipant } from "./ParticipantProvider";
import type { ReactNode } from "react";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import BookmarkBorderOutlinedIcon from "@mui/icons-material/BookmarkBorderOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";

type NavigationItem = "search" | "saved" | "mypage";

type ParticipantShellProps = {
  active?: NavigationItem;
  children: ReactNode;
  title?: string;
  showBack?: boolean;
  backHref?: string;
  feedbackLayout?: boolean;
  headerAction?: ReactNode;
};

const navigationItems: Array<{
  id: NavigationItem;
  href: string;
  icon: ReactNode;
  label: string;
}> = [
  { id: "search", href: "/", icon: <SearchOutlinedIcon />, label: "探す" },
  {
    id: "saved",
    href: "/saved",
    icon: <BookmarkBorderOutlinedIcon />,
    label: "保存済み",
  },
  {
    id: "mypage",
    href: "/mypage",
    icon: <AccountCircleOutlinedIcon />,
    label: "マイページ",
  },
];

export function ParticipantShell({
  active = "search",
  children,
  title,
  showBack = false,
  backHref,
  feedbackLayout = false,
  headerAction,
}: ParticipantShellProps) {
  const router = useRouter();
  const { unreadCount } = useParticipant();
  return (
    <div className="user-app" data-feedback-layout={feedbackLayout || undefined}>
      <header className="user-header">
        {showBack ? (
          <Link
            className="back-link"
            href={backHref ?? "/"}
            replace={!backHref}
            onNavigate={(event) => {
              if (backHref) return;
              const { navigation } = window as Window & { navigation?: { canGoBack: boolean } };
              if (!(navigation?.canGoBack ?? window.history.length > 1)) return;
              event.preventDefault();
              router.back();
            }}
          >
            {feedbackLayout ? <ChevronLeftIcon /> : <ArrowBackIosNewRoundedIcon />} 戻る
          </Link>
        ) : (
          <Link href="/" className="brand" aria-label="NexTech ホーム">
            <span className="brand-mark" aria-hidden="true">N</span>
            <span>NexTech</span>
          </Link>
        )}
        {title ? <h1 className="header-title">{title}</h1> : null}
        {headerAction ? <div className="header-action">{headerAction}</div> : !showBack ? (
          <Link
            className="notification-link"
            href="/notifications"
            aria-label="通知を見る"
          >
            <NotificationsNoneOutlinedIcon />
            {unreadCount > 0 && <span className="notification-dot" />}
          </Link>
        ) : (
          <span className="header-spacer" />
        )}
      </header>
      <main className="user-content">{children}</main>
      <nav className="bottom-navigation" aria-label="参加者メニュー">
        {navigationItems.map((item) => (
          <Link
            className={`bottom-navigation-item ${active === item.id ? "is-active" : ""}`}
            href={item.href}
            aria-current={active === item.id ? "page" : undefined}
            key={item.id}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
