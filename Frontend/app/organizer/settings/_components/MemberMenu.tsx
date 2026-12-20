"use client";

import MoreHorizOutlined from "@mui/icons-material/MoreHorizOutlined";
import { useEffect, useId, useRef, useState } from "react";

// メンバーの権限変更・削除のAPIがまだないため、項目は準備中として表示する
const MENU_ITEMS = ["権限を変更", "組織から外す"];

export default function MemberMenu({ memberName }: { memberName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);

  // メニューの外を押す、またはEscキーで閉じる
  useEffect(() => {
    if (!isOpen) return;
    const handlePointer = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-label={`${memberName}の操作`}
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-neutral-secondary hover:bg-bg-neutral-primary"
      >
        <MoreHorizOutlined aria-hidden="true" />
      </button>
      {isOpen && (
        <ul
          id={menuId}
          className="absolute right-0 top-full z-10 mt-1 w-48 rounded-xl border border-ol-neutral-primary bg-white py-2 shadow"
        >
          {MENU_ITEMS.map((label) => (
            <li key={label}>
              <button
                type="button"
                disabled
                className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-fg-neutral-secondary"
              >
                {label}
                <span className="text-xs">準備中</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
