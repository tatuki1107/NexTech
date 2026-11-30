"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, errorMessage } from "@/app/_lib/api";
import { useApiData } from "../_lib/use-api-data";
import { ApiState } from "./ApiState";
import styles from "./participant-extras.module.css";

type Privacy = { profileAudience: "organizers" | "private"; personalizeRecommendations: boolean; improveService: boolean };

function PrivacyForm({ initial }: { initial: Privacy }) {
  const [value, setValue] = useState(initial);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setIsSaving(true);
    try {
      const result = await apiRequest<{ data: Privacy }>("/me/privacy-settings", { method: "PATCH", body: JSON.stringify(value) });
      setValue(result.data);
      setMessage("変更を保存しました。");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={save}>
      <fieldset className={styles.section} disabled={isSaving}>
        <legend><strong>プロフィールの公開範囲</strong></legend>
        <label className={styles.settingRow}>
          <span><strong>参加したイベントの主催者のみ</strong><small>申込先の主催者にプロフィールを表示します</small></span>
          <input type="radio" name="profileAudience" checked={value.profileAudience === "organizers"}
            onChange={() => setValue({ ...value, profileAudience: "organizers" })} />
        </label>
        <label className={styles.settingRow}>
          <span><strong>公開しない</strong><small>申込管理に必要な氏名・連絡先に限って表示します</small></span>
          <input type="radio" name="profileAudience" checked={value.profileAudience === "private"}
            onChange={() => setValue({ ...value, profileAudience: "private" })} />
        </label>
      </fieldset>
      <fieldset className={styles.section} disabled={isSaving}>
        <legend><strong>データの利用</strong></legend>
        <label className={styles.settingRow}>
          <span><strong>おすすめの最適化</strong><small>参加履歴をおすすめに利用します</small></span>
          <input type="checkbox" role="switch" checked={value.personalizeRecommendations}
            onChange={(event) => setValue({ ...value, personalizeRecommendations: event.target.checked })} />
        </label>
        <label className={styles.settingRow}>
          <span><strong>サービス改善</strong><small>匿名データを品質改善に利用する場合の設定です</small></span>
          <input type="checkbox" role="switch" checked={value.improveService}
            onChange={(event) => setValue({ ...value, improveService: event.target.checked })} />
        </label>
      </fieldset>
      <button type="submit" className={styles.primaryButton} disabled={isSaving}>{isSaving ? "保存中…" : "変更を保存"}</button>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function PrivacySettings() {
  const { data, loading, error, reload } = useApiData<{ data: Privacy }>("/me/privacy-settings");
  return (
    <section className={styles.settingsSurface}>
      <h1>プライバシー設定</h1>
      <ApiState loading={loading} error={error} retry={reload} />
      {data && <PrivacyForm initial={data.data} />}
    </section>
  );
}
