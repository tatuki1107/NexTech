import { safeReturnTo } from "./api";
import type { AccountRole } from "../_components/AccountLayout";

export type AccountSearch = Promise<{ returnTo?: string | string[] }>;

export function accountDestination(value: string | string[] | undefined, role: AccountRole) {
  const path = safeReturnTo(typeof value === "string" ? value : null);
  if (role === "participant") return path;
  if (role === "admin") return /^\/admin(?:\/(events|organizers|registrations|history|analytics|reviews)(?:[/?]|$)|$)/.test(path) ? path : "/admin";
  return /^\/organizer(?:\/(event-management|request-management|acceptance|analytics-report|settings|invitation)(?:[/?]|$)|$)/.test(path) ? path : "/organizer";
}
