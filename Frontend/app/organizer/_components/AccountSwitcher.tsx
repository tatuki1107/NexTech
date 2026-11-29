"use client";
import Link from "next/link";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { useState } from "react";
import { useOrganizer, logoutOrganizer } from "./OrganizerProvider";
import { errorMessage } from "../_lib/api";
export default function AccountSwitcher() {
  const { user, organization, organizations, select } = useOrganizer();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-3 border-t border-white/20 p-3">
      <p className="text-sm">{user.displayName}</p>
      <label className="block text-xs">
        主催者を切り替え
        <span className="relative mt-2 block">
          <select
            aria-label="主催者を切り替え"
            value={organization.id}
            onChange={(event) => select(event.target.value)}
            className="w-full appearance-none rounded bg-white p-2 pr-8 text-fg-neutral-primary"
          >
            {organizations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronRight aria-hidden="true" fontSize="inherit"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-fg-neutral-secondary" />
        </span>
      </label>
      <Link href="/mypage" className="block text-sm hover:underline focus-visible:underline">
        参加者画面へ
      </Link>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await logoutOrganizer();
          } catch (e) {
            setError(errorMessage(e));
            setBusy(false);
          }
        }}
        className="text-sm hover:underline focus-visible:underline"
      >
        ログアウト
      </button>
      {error && (
        <p role="alert" className="text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
