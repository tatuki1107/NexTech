"use client";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ComponentProps, type FormEvent } from "react";
import Image from "next/image";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { ApiState } from "../../_components/ApiState";
import { useResource } from "../../_lib/use-resource";
import {
  apiRequest,
  changeStatus,
  organizerPath,
  errorMessage,
  type ManagedEvent,
  type Taxonomy,
} from "../../_lib/api";
import { eventPayload, type EventFormValues } from "../_lib/event-form";
import ConfirmDialog from "./ConfirmDialog";
import EventImagePicker, { type SelectedEventImage } from "./EventImagePicker";
import styles from "./event-form.module.css";

function Required() {
  return <span className={styles.required}>※ 必須</span>;
}

export default function EventForm({
  mode,
  initialValues,
  initialEvent,
}: {
  mode: "new" | "edit";
  initialValues: EventFormValues;
  initialEvent?: ManagedEvent;
}) {
  const router = useRouter();
  const { organization } = useOrganizer();
  const [values, setValues] = useState(initialValues);
  const saved = useRef(initialEvent);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [leave, setLeave] = useState(false);
  const [image, setImage] = useState<SelectedEventImage>();
  const [imageReading, setImageReading] = useState(false);
  const [taxonomyOpen, setTaxonomyOpen] = useState(false);
  const taxonomyId = useId();
  const publishSettings = useRef<HTMLDetailsElement>(null);
  const [tagSearch, setTagSearch] = useState("");
  const [knownTags, setKnownTags] = useState<Taxonomy[]>(
    initialEvent?.tags ?? [],
  );
  const canPublish = !initialEvent || initialEvent.status === "draft";
  const categories = useResource<Taxonomy[]>("/categories");
  const tags = useResource<Taxonomy[]>(
    "/tags?keyword=" + encodeURIComponent(tagSearch),
  );
  const set = <K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) => setValues((prev) => ({ ...prev, [key]: value }));
  async function save(publish: boolean) {
    if (lock.current || imageReading) return;
    if (publish && (!values.categoryId || !values.format)) {
      if (!values.categoryId) setTaxonomyOpen(true);
      if (!values.format && publishSettings.current) publishSettings.current.open = true;
      setError("公開にはカテゴリと開催形式を設定してください。");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const current = saved.current;
      const body = eventPayload(values, current);
      const response = await apiRequest<{ data: ManagedEvent }>(
        current
          ? `/events/${current.id}`
          : organizerPath(organization.id) + "/events",
        {
          method: current ? "PATCH" : "POST",
          body: JSON.stringify({
            ...body,
            imageBase64: image === null ? null : image?.dataUrl.split(",", 2)[1],
            ...(current ? { expectedVersion: current.version } : {}),
          }),
        },
      );
      saved.current = response.data;
      if (publish && response.data.status === "draft") {
        const published = await changeStatus(response.data.id, "published");
        saved.current = published.data;
      }
      router.push(`/organizer/event-management/${response.data.id}`);
    } catch (e) {
      setError(
        errorMessage(e) +
          (saved.current && !initialEvent
            ? "（作成済みの下書きを再利用して保存できます）"
            : ""),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(canPublish);
  }
  if (!categories.data)
    return (
      <ApiState
        error={categories.error || tags.error}
        retry={() => {
          categories.reload();
          tags.reload();
        }}
      />
    );
  const categoryOptions = [
    ...new Map(
      [
        ...(initialEvent?.category ? [initialEvent.category] : []),
        ...categories.data,
      ].map((item) => [item.id, item]),
    ).values(),
  ];
  const tagOptions = [
    ...new Map(
      [...knownTags, ...(tags.data ?? [])].map((item) => [item.id, item]),
    ).values(),
  ];
  const extraFields: Array<[keyof EventFormValues, string, string]> = [
    ["summary", "概要", "text"],
    ["endDate", "終了日（開催日と異なる場合）", "date"],
    ["address", "住所", "text"],
    ["applicationStart", "申込受付開始（日本時間）", "datetime-local"],
    ["applicationDeadline", "申込期限（日本時間）", "datetime-local"],
  ];
  const descriptionLimit = Math.max(500, initialValues.description.length);

  function renderInput(
    key: keyof EventFormValues,
    label: string,
    type = "text",
    attributes: ComponentProps<"input"> = {},
  ) {
    return (
      <input
        {...attributes}
        aria-label={label}
        className={styles.control}
        type={type}
        value={String(values[key])}
        onChange={(event) => {
          const value = event.target.value;
          if (key === "date") {
            setValues((previous) => ({
              ...previous,
              date: value,
              endDate: !previous.endDate || previous.endDate === previous.date ? value : previous.endDate,
            }));
          } else {
            set(key, value);
          }
        }}
      />
    );
  }

  return (
    <form onSubmit={submit} className={styles.form}>
      <div className={styles.header}>
        <button type="button" className={styles.back} onClick={() =>
          image !== undefined || JSON.stringify(values) !== JSON.stringify(initialValues)
            ? setLeave(true)
            : router.push("/organizer/event-management")
        }>
          <Image src="/icons/eventFormBack.svg" alt="" width={20} height={20} />
          イベント一覧に戻る
        </button>
        <h1>{mode === "new" ? "新規作成" : "編集"}</h1>
      </div>

      <fieldset disabled={busy} className={styles.fields}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>イベントタイトル <Required /></span>
          {renderInput("title", "イベントタイトル", "text", { required: true, maxLength: 160, placeholder: "イベントタイトルを入力" })}
        </label>
        <EventImagePicker
          existingImage={initialEvent?.hasImage ? `/api/v1/events/${initialEvent.id}/image` : undefined}
          selected={image}
          onChange={setImage}
          onReading={setImageReading}
        />

        <fieldset className={styles.field}>
          <legend className={styles.fieldLabel}>開催日時 <Required /></legend>
          <div className={styles.dateRow}>
            {renderInput("date", "開催日", "date")}
            <div className={styles.timeRow}>
              {renderInput("startTime", "開始時刻", "time")}
              <span aria-hidden="true">〜</span>
              {renderInput("endTime", "終了時刻", "time")}
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.location}>
          <legend className={styles.fieldLabel}>開催場所 <Required /></legend>
          {renderInput("venue", "開催場所", "text", { maxLength: 160, placeholder: "開催場所を入力" })}
          {renderInput("venueUrl", "MAP / 配信URL", "url", { maxLength: 2000, placeholder: "MAP / 配信URL （任意）" })}
        </fieldset>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>定員 <Required /></span>
          <span className={styles.capacityRow}>
            {renderInput("capacity", "定員", "number", { min: 1, step: 1, placeholder: "定員人数を入力" })}
            <span>名</span>
          </span>
        </label>

        <fieldset className={styles.field}>
          <legend className={styles.fieldLabel}>タグ / カテゴリ</legend>
          <div className={styles.tagBar}>
            {categoryOptions.filter((item) => item.id === values.categoryId).map((item) => (
              <button key={item.id} className={styles.chip} type="button"
                aria-label={item.name + "カテゴリを外す"} onClick={() => set("categoryId", "")}>
                {item.name}<Image src="/icons/eventFormRemoveTag.svg" alt="" width={20} height={20} />
              </button>
            ))}
            {tagOptions.filter((item) => values.tags.includes(item.id)).map((item) => (
              <button key={item.id} className={styles.chip} type="button"
                aria-label={item.name + "タグを外す"}
                onClick={() => set("tags", values.tags.filter((id) => id !== item.id))}>
                {item.name}<Image src="/icons/eventFormRemoveTag.svg" alt="" width={20} height={20} />
              </button>
            ))}
            <button type="button" className={styles.addTag} aria-expanded={taxonomyOpen}
              aria-controls={taxonomyId} onClick={() => setTaxonomyOpen(!taxonomyOpen)}>
              <span aria-hidden="true">＋</span>追加
            </button>
          </div>
          <div id={taxonomyId} className={styles.taxonomy} hidden={!taxonomyOpen}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>カテゴリ <Required /></span>
              <select aria-label="カテゴリ" value={values.categoryId}
                onChange={(event) => set("categoryId", event.target.value)} className={styles.control}>
                <option value="">未設定</option>
                {categoryOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <fieldset className={styles.field}>
              <legend className={styles.fieldLabel}>タグ（最大30件）</legend>
              <input type="search" aria-label="タグを検索" placeholder="タグを検索" maxLength={80}
                value={tagSearch} onChange={(event) => setTagSearch(event.target.value)} className={styles.control} />
              {!tags.data && <ApiState error={tags.error} retry={tags.reload} />}
              <div className={styles.tagOptions}>
                {tagOptions.map((tag) => (
                  <label key={tag.id}>
                    <input type="checkbox" checked={values.tags.includes(tag.id)}
                      disabled={!values.tags.includes(tag.id) && values.tags.length >= 30}
                      onChange={(event) => {
                        if (event.target.checked) {
                          setKnownTags((previous) => [...previous.filter((item) => item.id !== tag.id), tag]);
                          set("tags", [...values.tags, tag.id]);
                        } else {
                          set("tags", values.tags.filter((id) => id !== tag.id));
                        }
                      }} />
                    {tag.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </fieldset>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>イベント内容 <Required /></span>
          <span className={styles.description}>
            <textarea aria-label="イベント内容" value={values.description} maxLength={descriptionLimit}
              onChange={(event) => set("description", event.target.value)}
              placeholder="イベント内容を入力" className={styles.control} />
            <span aria-hidden="true">{values.description.length}/{descriptionLimit}</span>
          </span>
        </label>

        <details ref={publishSettings} className={styles.settings}>
          <summary>開催形式・詳細設定</summary>
          <div className={styles.settingsFields}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>開催形式 <Required /></span>
              <select aria-label="開催形式" value={values.format} onChange={(event) => set("format", event.target.value)} className={styles.control}>
                <option value="">未設定</option>
                <option value="offline">会場開催</option>
                <option value="online">オンライン</option>
                <option value="hybrid">ハイブリッド</option>
              </select>
            </label>
            {extraFields.map(([key, label, type]) => (
              <label key={key} className={styles.field}>
                <span className={styles.fieldLabel}>{label}</span>
                {renderInput(key, label, type, {
                  min: key === "endDate" ? (values.date || undefined) : undefined,
                  maxLength: key === "summary" ? 300 : key === "address" ? 1000 : undefined,
                })}
              </label>
            ))}
            <label className={styles.field}>
              <span className={styles.fieldLabel}>参加条件</span>
              <textarea maxLength={10000} value={values.participationConditions}
                onChange={(event) => set("participationConditions", event.target.value)}
                className={styles.control} />
            </label>
            <label className={styles.check}>
              <input type="checkbox" checked={values.waitlistEnabled}
                onChange={(event) => set("waitlistEnabled", event.target.checked)} />
              キャンセル待ちを受け付ける
            </label>
          </div>
        </details>
      </fieldset>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        {canPublish && (
          <button type="button" disabled={busy || imageReading || !values.title.trim()}
            className={styles.secondaryButton} onClick={() => void save(false)}>
            下書き保存
          </button>
        )}
        <button type="submit" disabled={busy || imageReading || !values.title.trim()} className={styles.primaryButton}>
          {busy ? "保存中…" : canPublish ? "保存して公開する" : "保存"}
        </button>
      </div>
      <ConfirmDialog
        isOpen={leave}
        title="入力内容が保存されていません"
        description="入力内容を破棄して一覧に戻りますか？"
        confirmLabel="破棄して戻る"
        cancelLabel="編集を続ける"
        onConfirm={() => router.push("/organizer/event-management")}
        onCancel={() => setLeave(false)}
      />
    </form>
  );
}
