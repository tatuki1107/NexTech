import { sqlClient } from "../db";
import type { CurrentUser } from "../lib/auth";
import { forbidden, notFound } from "../lib/errors";

type Permission = "read" | "edit-event" | "settings" | "members";

export const canManageOrganizer = async (user: CurrentUser, organizerId: string, permission: Permission = "read"): Promise<boolean> => {
  if (user.roles.includes("admin")) return true;
  const [access] = await sqlClient`SELECT CASE WHEN o.owner_user_id=${user.id} THEN 'owner' ELSE m.member_role END AS role
    FROM organizers o LEFT JOIN organizer_members m ON m.organizer_id=o.id AND m.user_id=${user.id}
    WHERE o.id=${organizerId} AND o.status='active'`;
  const role = access?.role;
  if (!role) return false;
  if (permission === "read") return true;
  if (role === "owner" || role === "admin") return true;
  if (role === "member") return permission !== "members";
  return role === "editor" && permission === "edit-event";
};

export const requireOrganizerAccess = async (user: CurrentUser, organizerId: string, permission: Permission = "read"): Promise<void> => {
  if (!(await canManageOrganizer(user, organizerId, permission))) throw forbidden();
};

export const requireEventAccess = async (user: CurrentUser, eventId: string, permission: Permission = "read"): Promise<{ organizerId: string }> => {
  const rows = await sqlClient`SELECT organizer_id AS "organizerId" FROM events WHERE id=${eventId}`;
  if (!rows[0]) throw notFound("イベントが見つかりません");
  const event = rows[0] as { organizerId: string };
  await requireOrganizerAccess(user, event.organizerId, permission);
  return event;
};
