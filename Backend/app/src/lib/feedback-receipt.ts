type ReceiptPrefix = "RPT" | "SUP";

const tokyoYear = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
});

export function formatReceiptNumber(prefix: ReceiptPrefix, sequence: number, createdAt: string | Date) {
  const year = tokyoYear.format(new Date(createdAt));
  return `${prefix}-${year}-${String(sequence).padStart(4, "0")}`;
}
