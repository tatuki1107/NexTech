import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
export const CONTROL =
  "rounded-xl border border-ol-neutral-primary bg-white px-4 py-3 text-fg-neutral-primary disabled:opacity-50";
export const BUTTON =
  "rounded-xl bg-fg-brand-primary px-5 py-3 font-bold text-white disabled:opacity-50";
export function ApiState({
  error,
  retry,
}: {
  error?: string;
  retry?: () => void;
}) {
  return (
    <div
      className="space-y-4 rounded-xl border border-ol-neutral-primary bg-white p-6"
      role={error ? "alert" : "status"}
    >
      {error && <><WarningAmberOutlined aria-hidden="true" className="text-fg-warning-primary" /><h2 className="font-bold">データを取得できませんでした</h2></>}
      <p>{error ?? "読み込み中…"}</p>
      {error && retry && (
        <button type="button" onClick={retry} className={CONTROL}>
          再読み込み
        </button>
      )}
    </div>
  );
}
export function PageTitle({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className={description
      ? "-mx-4 -mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-ol-neutral-primary bg-white px-4 py-6 md:-mx-9 md:px-9"
      : "flex flex-wrap items-center justify-between gap-4"}>
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && <p className="mt-2 text-sm text-fg-neutral-secondary">{description}</p>}
      </div>
      {children}
    </header>
  );
}
