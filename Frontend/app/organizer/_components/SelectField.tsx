import type { SelectHTMLAttributes } from "react";

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  // 幅などの外側の指定。見た目の基本はこの部品で揃える
  wrapperClassName?: string;
};

export default function SelectField({
  wrapperClassName = "",
  className = "",
  children,
  ...props
}: SelectFieldProps) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        {...props}
        className={`h-14 w-full appearance-none rounded-xl border border-ol-neutral-primary bg-white pl-4 pr-12 text-base text-fg-neutral-primary focus:outline-2 focus:outline-fg-brand-primary disabled:opacity-50 ${className}`}
      >
        {children}
      </select>
      {/* ブラウザ標準の矢印は右端に寄るため、標準の矢印を消して自前の矢印を置く */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-neutral-primary"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}
