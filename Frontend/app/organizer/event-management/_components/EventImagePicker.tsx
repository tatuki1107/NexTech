"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import styles from "./event-form.module.css";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const IMAGE_ERROR = "1MB以内のJPEG、PNG、WebP画像を選択してください。";

export type SelectedEventImage = { dataUrl: string; name: string } | null | undefined;

export default function EventImagePicker({
  existingImage,
  selected,
  onChange,
  onReading,
}: {
  existingImage?: string;
  selected: SelectedEventImage;
  onChange: (image: SelectedEventImage) => void;
  onReading: (reading: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const preview = selected === undefined ? existingImage : selected?.dataUrl;

  function finish(message = "") {
    setError(message);
    setReading(false);
    onReading(false);
  }

  function read(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > 1024 * 1024 || file.size === 0) {
      setError(IMAGE_ERROR);
      return;
    }
    setReading(true);
    onReading(true);
    setError("");
    const reader = new FileReader();
    reader.onerror = () => finish("画像を読み込めませんでした。");
    reader.onload = async () => {
      if (typeof reader.result !== "string") {
        finish(IMAGE_ERROR);
        return;
      }
      const previewImage = new window.Image();
      previewImage.src = reader.result;
      try {
        await previewImage.decode();
        onChange({ dataUrl: reader.result, name: file.name });
        finish();
      } catch {
        finish("画像を読み込めませんでした。");
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className={styles.field}>
      <p className={styles.fieldLabel}>イベント画像 <span className={styles.optional}>（任意）</span></p>
      <div className={styles.imagePanel}>
        <div className={styles.previewGroup}>
          <div className={styles.preview}>
            {preview ? (
              <Image src={preview} alt="イベント画像のプレビュー" width={120} height={80} unoptimized />
            ) : (
              <Image src="/icons/eventFormImage.svg" alt="" width={24} height={24} className={styles.previewIcon} />
            )}
          </div>
          <p>{selected?.name || (preview ? "設定済みの画像" : "選んだ画像をここで確認できます")}</p>
        </div>
        <div className={styles.imageControls}>
          <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} hidden
            aria-label="イベント画像"
            onChange={(event) => {
              read(event.target.files?.[0]);
              event.target.value = "";
            }} />
          {preview && <button className={styles.textButton} type="button" disabled={reading}
            onClick={() => { onChange(existingImage ? null : undefined); setError(""); }}>削除</button>}
          <button type="button" className={styles.secondaryButton} disabled={reading}
            aria-describedby={error ? errorId : undefined} onClick={() => input.current?.click()}>
            {reading ? "読み込み中…" : "画像を選択"}
          </button>
        </div>
      </div>
      {error && <p role="alert" id={errorId} className={styles.error}>{error}</p>}
    </div>
  );
}
