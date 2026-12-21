import Link from "next/link";
import ChevronLeftOutlined from "@mui/icons-material/ChevronLeftOutlined";

const BACK_CLASS =
  "flex w-fit items-center gap-1 text-sm text-fg-neutral-secondary hover:underline focus-visible:outline-2 focus-visible:outline-fg-brand-primary";

type BackLinkProps = {
  label: string;
} &
  // 通常はリンクとして移動する
  (| { href: string; onClick?: never }
    // 入力途中の確認を出す画面では、ボタンとして呼び出し元の処理に任せる
    | { onClick: () => void; href?: never }
  );

export default function BackLink({ label, href, onClick }: BackLinkProps) {
  const content = (
    <>
      <ChevronLeftOutlined aria-hidden="true" fontSize="small" />
      {label}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={BACK_CLASS}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={BACK_CLASS}>
      {content}
    </button>
  );
}
