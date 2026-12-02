import type { Registration } from "../../_lib/api";

// 参加枠を使う状態。Backendの集計の定義に合わせる
const OCCUPYING_STATUSES: Registration["status"][] = [
  "pending",
  "confirmed",
  "checked_in",
  "no_show",
];

export function isOccupyingStatus(status: Registration["status"]): boolean {
  return OCCUPYING_STATUSES.includes(status);
}

export type RegistrationCounts = {
  applied: number;
  checkedIn: number;
  notCheckedIn: number;
};

export function countRegistrations(rows: Registration[]): RegistrationCounts {
  return {
    applied: rows.filter((row) => isOccupyingStatus(row.status)).length,
    checkedIn: rows.filter((row) => row.status === "checked_in").length,
    notCheckedIn: rows.filter((row) => row.status === "confirmed").length,
  };
}