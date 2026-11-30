"use client";
import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { useOrganizer, logoutOrganizer } from "./OrganizerProvider";
import { errorMessage } from "../_lib/api";
import styles from "./organizer-sidebar.module.css";
export default function AccountSwitcher() {
  const { user, organization, organizations, select } = useOrganizer();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div className={styles.account} onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        toggle.current?.focus();
      }
    }}>
      <button ref={toggle} type="button" className={styles.accountToggle}
        aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
        <Image src="/icons/organizerAccountPlaceholder.png" alt="" width={50} height={50} className={styles.avatar} />
        <span className={styles.accountName}>
          <strong>{user.displayName}</strong>
          <span>主催者アカウント</span>
        </span>
        <Image src="/icons/organizerAccountChevron.svg" alt="" width={20} height={20} className={styles.chevron} />
      </button>
      <div id={menuId} className={styles.accountMenu} hidden={!open}>
        <p>主催者を切り替え</p>
        <ul aria-label="主催者を切り替え">
          {organizations.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === organization.id}
                onClick={() => {
                  select(item.id);
                  setOpen(false);
                  toggle.current?.focus();
                }}>
                {item.displayName || item.name}
              </button>
            </li>
          ))}
        </ul>
        <Link href="/mypage">参加者画面へ</Link>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await logoutOrganizer();
            } catch (error) {
              setError(errorMessage(error));
              setBusy(false);
            }
          }}
        >
          ログアウト
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
