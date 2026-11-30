"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import styles from "@/app/_components/alignment.module.css";

type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  appearance?: { tone: "brand" | "danger"; icon: ReactNode; stackActions?: boolean };
  children?: ReactNode;
  isBusy?: boolean;
  isConfirmDisabled?: boolean;
  className?: string;
};

export default function ConfirmDialog({
  isOpen, title, description, confirmLabel, cancelLabel, onConfirm, onCancel,
  appearance, children, isBusy = false, isConfirmDisabled = false, className = "",
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const stackActions = appearance?.stackActions;
  const confirm = (
    <button type="button" onClick={onConfirm} disabled={isBusy || isConfirmDisabled} data-tone={appearance?.tone}
      className={appearance?.tone === "brand" ? styles.primary : styles.danger}>{confirmLabel}</button>
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isBusy) onCancel();
      }}
      className={(appearance
        ? "m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[600px] overflow-auto rounded-xl bg-white p-6 backdrop:bg-[#0f1b32]/50 sm:p-9" + (stackActions ? " sm:max-w-[360px]" : "")
        : "m-auto w-[calc(100%-32px)] max-w-md rounded-xl p-6 backdrop:bg-black/40") + " " + className}
    >
      {appearance && <div className={styles.resultIcon + " mx-auto mb-4 " + (appearance.tone === "danger" ? styles.dangerIcon : "")}>{appearance.icon}</div>}
      <h2 id={titleId} className={(appearance ? "text-center text-2xl " : "text-lg ") + "font-bold text-fg-neutral-primary"}>{title}</h2>
      <p id={descriptionId} className={(appearance ? "text-center " : "") + "mt-3 text-sm leading-relaxed text-fg-neutral-secondary"}>{description}</p>
      {children && <div className="mt-5 grid gap-4">{children}</div>}
      <div className={stackActions ? "mt-6 grid gap-2" : appearance ? styles.actions + " mt-6" : "mt-6 flex justify-end gap-3"}>
        {stackActions && confirm}
        <button type="button" onClick={onCancel} disabled={isBusy} className={stackActions ? styles.centerLink + " p-2" : styles.secondary}>{cancelLabel}</button>
        {!stackActions && confirm}
      </div>
    </dialog>
  );
}
