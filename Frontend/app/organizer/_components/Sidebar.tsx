"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import AccountSwitcher from "./AccountSwitcher";
import styles from "./organizer-sidebar.module.css";

type MenuItem = {
  label: string;
  href: string;
  iconSrc: string;
};

const menuItems: MenuItem[] = [
  {
    label: "ダッシュボード",
    href: "/organizer",
    iconSrc: "/icons/dashboardIcon.svg",
  },
  {
    label: "イベント管理",
    href: "/organizer/event-management",
    iconSrc: "/icons/eventManagementIcon.svg",
  },
  {
    label: "申込管理",
    href: "/organizer/request-management",
    iconSrc: "/icons/requestManagementIcon.svg",
  },
  {
    label: "当日受付",
    href: "/organizer/acceptance",
    iconSrc: "/icons/acceptanceIcon.svg",
  },
  {
    label: "分析レポート",
    href: "/organizer/analytics-report",
    iconSrc: "/icons/analyticsReportIcon.svg",
  },
  {
    label: "設定",
    href: "/organizer/settings",
    iconSrc: "/icons/organizerSettingsIcon.svg",
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <nav aria-label="主催者メニュー" className={styles.sidebar}>
      <div className={styles.header}>
        <div className={styles.logo}><span aria-hidden="true">N</span>NexTech</div>
      </div>
      <ul className={styles.navigation}>
        {menuItems.map((item) => {
          const isActive =
            item.href === "/organizer"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={styles.navLink}
              >
                <Image src={item.iconSrc} alt="" width={24} height={24} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <AccountSwitcher />
    </nav>
  );
}
