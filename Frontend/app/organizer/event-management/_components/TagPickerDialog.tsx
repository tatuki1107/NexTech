"use client";

import { useEffect, useId, useRef, useState } from "react";

import { ApiState } from "../../_components/ApiState";
import type { Taxonomy } from "../../_lib/api";
import { useResource } from "../../_lib/use-resource";

const MAX_TAGS = 30;

type TagPickerDialogProps = {
  selectedTags: Taxonomy[];
  onConfirm: (tags: Taxonomy[]) => void;
  onClose: () => void;
};

export default function TagPickerDialog({
  selectedTags,
  onConfirm,
  onClose,
}: TagPickerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [search, setSearch] = useState("");
  // 決定するまでは、フォームの値を変えない
  const [draft, setDraft] = useState<Taxonomy[]>(selectedTags);
  const tags = useResource<Taxonomy[]>(
    "/tags?keyword=" + encodeURIComponent(search),
  );

  // 表示されたときに開く。Escキーとフォーカス制御はブラウザ標準の<dialog>に任せる
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const isSelected = (id: string) => draft.some((tag) => tag.id === id);

  const handleToggle = (tag: Taxonomy) => {
    setDraft((prev) => {
      if (prev.some((item) => item.id === tag.id)) {
        return prev.filter((item) => item.id !== tag.id);
      }
      return prev.length >= MAX_TAGS ? prev : [...prev, tag];
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-full max-w-lg rounded-xl p-6 backdrop:bg-black/40"
    >
      <h2 id={titleId} className="text-lg font-bold text-fg-neutral-primary">
        タグを選択
      </h2>

      <div className="mt-4 flex min-h-10 flex-wrap gap-2">
        {draft.length === 0 ? (
          <p className="text-sm text-fg-neutral-secondary">
            選択中のタグはありません
          </p>
        ) : (
          draft.map((tag) => (
            <button
              key={tag.id}
              type="button"
              aria-label={`${tag.name}の選択を外す`}
              onClick={() => handleToggle(tag)}
              className="flex items-center gap-2 rounded-lg bg-bg-neutral-primary px-3 py-1 text-sm text-fg-neutral-primary"
            >
              {tag.name}
              <span aria-hidden="true">×</span>
            </button>
          ))
        )}
      </div>
      <p className="mt-2 text-xs text-fg-neutral-secondary">
        {draft.length} / {MAX_TAGS}件
      </p>

      <input
        type="search"
        aria-label="タグを検索"
        placeholder="タグを検索"
        maxLength={80}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="mt-4 h-12 w-full rounded-xl border border-ol-neutral-primary bg-white px-4 text-base text-fg-neutral-primary placeholder:text-fg-neutral-secondary focus:outline-2 focus:outline-fg-brand-primary"
      />

      <div className="mt-3 max-h-72 overflow-y-auto">
        {!tags.data ? (
          <ApiState error={tags.error} retry={tags.reload} />
        ) : tags.data.length === 0 ? (
          <p className="py-4 text-center text-sm text-fg-neutral-secondary">
            該当するタグがありません
          </p>
        ) : (
          <ul className="space-y-1">
            {tags.data.map((tag) => (
              <li key={tag.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-base text-fg-neutral-primary hover:bg-bg-neutral-primary">
                  <input
                    type="checkbox"
                    checked={isSelected(tag.id)}
                    disabled={!isSelected(tag.id) && draft.length >= MAX_TAGS}
                    onChange={() => handleToggle(tag)}
                    className="h-4 w-4 accent-fg-brand-primary"
                  />
                  {tag.name}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="h-12 rounded-xl border-2 border-fg-neutral-secondary px-6 text-base font-bold text-fg-neutral-secondary"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={() => onConfirm(draft)}
          className="h-12 rounded-xl bg-fg-brand-primary px-6 text-base font-bold text-fg-inverse-primary"
        >
          決定
        </button>
      </div>
    </dialog>
  );
}
