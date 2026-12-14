import { sqlClient } from "../db";
import type { CurrentUser } from "../lib/auth";
import { ApiError, notFound } from "../lib/errors";
import { canManageOrganizer } from "./access";

export const MAX_EVENT_IMAGE_BYTES = 1024 * 1024;
export const MAX_EVENT_IMAGE_BASE64_LENGTH = Math.ceil(MAX_EVENT_IMAGE_BYTES / 3) * 4;

function imageContentType(bytes: Buffer): string | undefined {
  if (
    bytes.length >= 33 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    bytes.toString("ascii", 12, 16) === "IHDR"
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
    bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217
  ) return "image/jpeg";
  if (
    bytes.length >= 20 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.readUInt32LE(4) + 8 === bytes.length &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16))
  ) return "image/webp";
}

export function parseEventImage(value: string | null | undefined) {
  if (value == null) return value;
  const bytes = Buffer.from(value, "base64");
  const contentType = imageContentType(bytes);
  if (bytes.length > MAX_EVENT_IMAGE_BYTES || bytes.toString("base64") !== value || !contentType)
    throw new ApiError(422, "VALIDATION_ERROR", "1MB以内のJPEG、PNG、WebP画像を選択してください");
  return { bytes, contentType };
}

export async function saveEventImage(
  tx: Pick<typeof sqlClient, "unsafe">,
  eventId: string,
  image: ReturnType<typeof parseEventImage>,
): Promise<"added" | "replaced" | "removed" | undefined> {
  if (image === undefined) return;
  if (image === null) {
    const removed = await tx.unsafe("DELETE FROM event_images WHERE event_id=$1 RETURNING event_id", [eventId]);
    return removed.length ? "removed" : undefined;
  }
  const existing = await tx.unsafe("SELECT 1 FROM event_images WHERE event_id=$1", [eventId]);
  await tx.unsafe(
    `INSERT INTO event_images (event_id, content_type, data) VALUES ($1, $2, $3)
     ON CONFLICT (event_id) DO UPDATE SET content_type=EXCLUDED.content_type, data=EXCLUDED.data`,
    [eventId, image.contentType, image.bytes],
  );
  return existing.length ? "replaced" : "added";
}

export async function getEventImage(eventId: string, user: CurrentUser | null) {
  const [image] = await sqlClient<{
    content_type: string;
    data: Uint8Array;
    organizer_id: string;
    visible_by_link: boolean;
  }[]>`SELECT i.content_type, i.data, e.organizer_id,
    (e.status='published' AND e.visibility<>'private' AND o.status='active') AS visible_by_link
    FROM event_images i JOIN events e ON e.id=i.event_id JOIN organizers o ON o.id=e.organizer_id
    WHERE i.event_id=${eventId}`;
  if (!image || (!image.visible_by_link && (!user || !(await canManageOrganizer(user, image.organizer_id)))))
    throw notFound("イベント画像が見つかりません");
  return new Response(Uint8Array.from(image.data), {
    headers: {
      "content-type": image.content_type,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
