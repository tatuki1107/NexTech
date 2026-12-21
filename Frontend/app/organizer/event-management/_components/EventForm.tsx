"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type ComponentProps, type FormEvent } from "react";
import Image from "next/image";
import { useOrganizer } from "../../_components/OrganizerProvider";
import { ApiState } from "../../_components/ApiState";
import SelectField from "../../_components/SelectField";
import { useResource } from "../../_lib/use-resource";
import {
  apiRequest,
  changeStatus,
  organizerPath,
  errorMessage,
  eventView,
  type ManagedEvent,
  type Taxonomy,
} from "../../_lib/api";
import { eventPayload, type EventFormValues } from "../_lib/event-form";
import ConfirmDialog from "./ConfirmDialog";
import EventImagePicker, { type SelectedEventImage } from "./EventImagePicker";
import EventManagementActions from "./EventManagementActions";
import TagPickerDialog from "./TagPickerDialog";
import styles from "./event-form.module.css";
import BackLink from "../../_components/BackLink";

const FORMAT_OPTIONS = [
  { value: "offline", label: "会場開催" },
  { value: "online", label: "オンライン" },
  { value: "hybrid", label: "ハイブリッド" },
];

const PICKER_TYPES = ["date", "time", "datetime-local"];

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
  const { organization, canEditEvents } = useOrganizer();
  const [values, setValues] = useState(initialValues);
  const saved = useRef(initialEvent);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [leave, setLeave] = useState(false);
  const [image, setImage] = useState<SelectedEventImage>();
  const [imageReading, setImageReading] = useState(false);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  // チップに名前を出すため、選んだタグの情報を覚えておく
  const [knownTags, setKnownTags] = useState<Taxonomy[]>(
    initialEvent?.tags ?? [],
  );
  const canPublish = !initialEvent || initialEvent.status === "draft";
  // 一つ上の階層に戻す。新規作成は一覧、編集はそのイベントの詳細
  const backHref = initialEvent
    ? `/organizer/event-management/${initialEvent.id}`
    : "/organizer/event-management";
  const backLabel = initialEvent ? "イベント詳細に戻る" : "イベント一覧に戻る";
  const categories = useResource<Taxonomy[]>("/categories");
  const set = <K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) => setValues((prev) => ({ ...prev, [key]: value }));

  async function save(publish: boolean) {
    if (lock.current || imageReading) return;
    if (publish && (!values.categoryId || !values.format)) {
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
            imageBase64:
              image === null ? null : image?.dataUrl.split(",", 2)[1],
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
    return <ApiState error={categories.error} retry={categories.reload} />;

  const categoryOptions = [
    ...new Map(
      [
        ...(initialEvent?.category ? [initialEvent.category] : []),
        ...categories.data,
      ].map((item) => [item.id, item]),
    ).values(),
  ];
  const selectedTags = values.tags
    .map((id) => knownTags.find((tag) => tag.id === id))
    .filter((tag): tag is Taxonomy => tag !== undefined);
  const descriptionLimit = Math.max(500, initialValues.description.length);
  const hasVenue = values.format === "offline" || values.format === "hybrid";
  const hasOnline = values.format === "online" || values.format === "hybrid";

  function handleConfirmTags(tags: Taxonomy[]) {
    setKnownTags((prev) => [
      ...new Map([...prev, ...tags].map((tag) => [tag.id, tag])).values(),
    ]);
    set(
      "tags",
      tags.map((tag) => tag.id),
    );
    setIsTagPickerOpen(false);
  }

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
        // 日付・時刻は、アイコンだけでなく入力欄のどこを押しても選択欄を開く
        onClick={
          PICKER_TYPES.includes(type)
            ? (event) => {
                try {
                  event.currentTarget.showPicker();
                } catch {
                  // 未対応のブラウザでは、通常の入力欄として使える
                }
              }
            : undefined
        }
        onChange={(event) => {
          const value = event.target.value;
          if (key === "date") {
            setValues((previous) => ({
              ...previous,
              date: value,
              endDate:
                !previous.endDate || previous.endDate === previous.date
                  ? value
                  : previous.endDate,
            }));
          } else {
            set(key, value);
          }
        }}
      />
    );
  }

  return (
    <>
      <form onSubmit={submit} className={styles.form}>
        <div className={styles.header}>
          <BackLink
            label={backLabel}
            onClick={() =>
              image !== undefined ||
              JSON.stringify(values) !== JSON.stringify(initialValues)
                ? setLeave(true)
                : router.push(backHref)
            }
          />
          <h1>{mode === "new" ? "新規作成" : "編集"}</h1>
        </div>

        <fieldset disabled={busy} className={styles.fields}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              イベントタイトル <Required />
            </span>
            {renderInput("title", "イベントタイトル", "text", {
              required: true,
              maxLength: 160,
              placeholder: "イベントタイトルを入力",
            })}
          </label>

          <EventImagePicker
            existingImage={
              initialEvent?.hasImage
                ? `/api/v1/events/${initialEvent.id}/image`
                : undefined
            }
            selected={image}
            onChange={setImage}
            onReading={setImageReading}
          />

          {/* 開始と終了を同じ形で並べ、日をまたぐイベントも同じ操作で入力できるようにする */}
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>
              開催日時 <Required />
            </legend>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-10 text-sm text-fg-neutral-secondary">
                  開始
                </span>
                <div className="w-60">
                  {renderInput("date", "開始日", "date")}
                </div>
                <div className="w-36">
                  {renderInput("startTime", "開始時刻", "time")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-10 text-sm text-fg-neutral-secondary">
                  終了
                </span>
                <div className="w-60">
                  {renderInput("endDate", "終了日", "date", {
                    min: values.date || undefined,
                  })}
                </div>
                <div className="w-36">
                  {renderInput("endTime", "終了時刻", "time")}
                </div>
              </div>
            </div>
          </fieldset>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>
              開催形式 <Required />
            </legend>
            <div className="flex flex-wrap gap-3">
              {FORMAT_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`flex h-12 cursor-pointer items-center gap-2 rounded-xl border-2 px-5 text-base font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-fg-brand-primary ${
                    values.format === option.value
                      ? "border-fg-brand-primary bg-bg-accent-blue text-fg-brand-primary"
                      : "border-ol-neutral-primary bg-white text-fg-neutral-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    value={option.value}
                    checked={values.format === option.value}
                    onChange={() => set("format", option.value)}
                    className="h-4 w-4 accent-fg-brand-primary"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>
              開催場所 <Required />
            </legend>
            {!values.format ? (
              <p className="text-sm text-fg-neutral-secondary">
                開催形式を選ぶと、入力欄が表示されます。
              </p>
            ) : (
              <div className="space-y-3">
                {hasVenue &&
                  renderInput("venue", "会場名", "text", {
                    maxLength: 160,
                    placeholder: "会場名を入力",
                  })}
                {hasVenue &&
                  renderInput("address", "住所", "text", {
                    maxLength: 1000,
                    placeholder: "住所を入力",
                  })}
                {hasOnline &&
                  renderInput("venueUrl", "配信URL", "url", {
                    maxLength: 2000,
                    placeholder: "配信URLを入力",
                  })}
              </div>
            )}
          </fieldset>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>
              定員 <Required />
            </legend>
            <div className="flex items-center gap-3">
              <div className="w-40">
                {renderInput("capacity", "定員", "number", {
                  min: 1,
                  step: 1,
                  placeholder: "人数",
                })}
              </div>
              <span>名</span>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-fg-neutral-primary">
              <input
                type="checkbox"
                checked={values.waitlistEnabled}
                onChange={(event) =>
                  set("waitlistEnabled", event.target.checked)
                }
                className="h-4 w-4 accent-fg-brand-primary"
              />
              満席のとき、キャンセル待ちを受け付ける
            </label>
          </fieldset>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>申込期間</legend>
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-64">
                {renderInput(
                  "applicationStart",
                  "申込受付開始（日本時間）",
                  "datetime-local",
                )}
              </div>
              <span aria-hidden="true">〜</span>
              <div className="w-64">
                {renderInput(
                  "applicationDeadline",
                  "申込期限（日本時間）",
                  "datetime-local",
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-fg-neutral-secondary">
              日本時間で入力してください。
            </p>
          </fieldset>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              カテゴリ <Required />
            </span>
            <SelectField
              aria-label="カテゴリ"
              value={values.categoryId}
              onChange={(event) => set("categoryId", event.target.value)}
              wrapperClassName="w-72"
            >
              <option value="">未設定</option>
              {categoryOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
          </label>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>タグ</legend>
            <div className={styles.tagBar}>
              {selectedTags.map((item) => (
                <button
                  key={item.id}
                  className={styles.chip}
                  type="button"
                  aria-label={item.name + "タグを外す"}
                  onClick={() =>
                    set(
                      "tags",
                      values.tags.filter((id) => id !== item.id),
                    )
                  }
                >
                  {item.name}
                  <Image
                    src="/icons/eventFormRemoveTag.svg"
                    alt=""
                    width={20}
                    height={20}
                  />
                </button>
              ))}
              <button
                type="button"
                className={styles.addTag}
                onClick={() => setIsTagPickerOpen(true)}
              >
                <span aria-hidden="true">＋</span>追加
              </button>
            </div>
          </fieldset>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              イベント内容 <Required />
            </span>
            <span className={styles.description}>
              <textarea
                aria-label="イベント内容"
                value={values.description}
                maxLength={descriptionLimit}
                onChange={(event) => set("description", event.target.value)}
                placeholder="イベント内容を入力"
                className={styles.control}
              />
              <span aria-hidden="true">
                {values.description.length}/{descriptionLimit}
              </span>
            </span>
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>参加条件</span>
            <textarea
              aria-label="参加条件"
              maxLength={10000}
              value={values.participationConditions}
              onChange={(event) =>
                set("participationConditions", event.target.value)
              }
              placeholder="参加条件があれば入力（任意）"
              className={styles.control}
            />
          </label>
        </fieldset>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <div className={styles.actions}>
          {mode === "edit" && initialEvent && (
            <EventManagementActions
              event={eventView(initialEvent)}
              onChanged={() => router.refresh()}
              canEdit={canEditEvents}
              variant="cancel"
            />
          )}
          {canPublish && (
            <button
              type="button"
              disabled={busy || imageReading || !values.title.trim()}
              className={styles.secondaryButton}
              onClick={() => void save(false)}
            >
              下書き保存
            </button>
          )}
          <button
            type="submit"
            disabled={busy || imageReading || !values.title.trim()}
            className={styles.primaryButton}
          >
            {busy ? "保存中…" : canPublish ? "保存して公開する" : "保存"}
          </button>
        </div>

        <ConfirmDialog
          isOpen={leave}
          title="入力内容が保存されていません"
          description="入力内容を破棄して戻りますか？"
          confirmLabel="破棄して戻る"
          cancelLabel="編集を続ける"
          onConfirm={() => router.push(backHref)}
          onCancel={() => setLeave(false)}
        />
      </form>

      {/* フォームの外に置く。中に置くと、検索欄でEnterを押したときにフォームが送信されるため */}
      {isTagPickerOpen && (
        <TagPickerDialog
          selectedTags={selectedTags}
          onConfirm={handleConfirmTags}
          onClose={() => setIsTagPickerOpen(false)}
        />
      )}
    </>
  );
}
