import { beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { sqlClient } from "../src/db";
import { createAccessToken } from "../src/lib/auth";
import { generateParticipationUrlNotifications } from "../src/services/notifications";

const app = createApp(), prefix = crypto.randomUUID();
async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const response = await app.handle(new Request(`http://localhost/api/v1${path}`, { method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body) }));
  return { status: response.status, cacheControl: response.headers.get("cache-control"), body: response.status === 204 ? null : await response.json() };
}

describe.skipIf(process.env.RUN_DB_TESTS !== "1")("participation URL access and delivery", () => {
  let owner: string, attendee: string, waiter: string, ownerToken: string, token: string, waiterToken: string, organizer: string, category: string;
  const url = "https://example.test/time-controlled-room";
  beforeAll(async () => {
    const ids: string[] = [];
    for (let index = 0; index < 3; index++) {
      const [user] = await sqlClient`INSERT INTO users(email,password_hash,display_name) VALUES (${`url-${index}-${prefix}@example.test`},'unused','URL Test') RETURNING id`;
      ids.push(String(user.id));
      await sqlClient`INSERT INTO user_roles(user_id,role_code) VALUES (${user.id},${index === 0 ? "admin" : "participant"})`;
    }
    [owner, attendee, waiter] = ids as [string, string, string];
    ownerToken = await createAccessToken(owner); token = await createAccessToken(attendee); waiterToken = await createAccessToken(waiter);
    const [org] = await sqlClient`INSERT INTO organizers(owner_user_id,name,slug) VALUES (${owner},'URL Test',${prefix}) RETURNING id`; organizer = String(org.id);
    const [cat] = await sqlClient`INSERT INTO categories(name,slug) VALUES ('URL Test',${prefix}) RETURNING id`; category = String(cat.id);
  });
  const event = async (startHours = 2, endHours = 3, capacity = 10) => {
    const start = new Date(Date.now() + startHours * 3_600_000).toISOString();
    const end = new Date(Date.now() + endHours * 3_600_000).toISOString();
    const [row] = await sqlClient`INSERT INTO events(organizer_id,category_id,created_by,title,description,format,venue_name,online_url,timezone,start_at,end_at,capacity,status,waitlist_enabled)
      VALUES (${organizer},${category},${owner},'URL Release','Test','online','Hall',${url},'Asia/Tokyo',${start},${end},${capacity},'published',true) RETURNING id`;
    return String(row.id);
  };
  const register = (id: string, user = attendee, status = "confirmed") => sqlClient.unsafe(
    "INSERT INTO registrations(event_id,user_id,status,confirmed_at,waitlist_position) VALUES($1,$2,$3::varchar,now(),CASE WHEN $3::varchar='waitlisted' THEN 1 ELSE NULL END)", [id, user, status]);
  const notices = async (id: string, accessToken = token) => ((await call("/me/notifications?perPage=100", accessToken)).body.data as Array<{ eventId: string; onlineUrl: string | null; message: string; isParticipationUrlNotice: boolean }>).filter(n => n.eventId === id && n.isParticipationUrlNotice);

  test("confirmed attendees get a release time but no early URL; management preview still works", async () => {
    const id = await event(48, 49); await register(id);
    const detail = await call(`/events/${id}`, token);
    expect(detail.cacheControl).toBe("private, no-store");
    expect((await call("/me/notifications", token)).cacheControl).toBe("private, no-store");
    expect(detail.body.data.onlineUrl).toBeNull(); expect(detail.body.data.onlineUrlAvailableAt).toBeTruthy();
    expect(JSON.stringify(detail.body)).not.toContain(url);
    expect((await call(`/events/${id}`, ownerToken)).body.data.onlineUrl).toBeNull();
    expect((await call(`/organizers/${organizer}/events/${id}`, ownerToken)).body.data.onlineUrl).toBe(url);
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
  });

  test("SQL delivery obeys exact release/end boundaries and parallel retries deduplicate", async () => {
    const id = await event(); await register(id);
    const [row] = await sqlClient`SELECT start_at,end_at FROM events WHERE id=${id}`;
    const release = new Date((row.start_at as Date).getTime() - 86_400_000);
    expect(await generateParticipationUrlNotifications({ eventId: id, now: new Date(release.getTime() - 1) })).toBe(0);
    const counts = await Promise.all(Array.from({ length: 6 }, () => generateParticipationUrlNotifications({ eventId: id, now: release })));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    expect(await generateParticipationUrlNotifications({ eventId: id, now: row.end_at as Date })).toBe(0);
    await sqlClient`DELETE FROM user_notifications WHERE event_id=${id} AND dedupe_key LIKE 'participation-url:%'`;
    expect(await generateParticipationUrlNotifications({ eventId: id, now: row.end_at as Date })).toBe(0);
    expect(await generateParticipationUrlNotifications({ eventId: id, now: new Date((row.end_at as Date).getTime() - 1) })).toBe(1);
    const received = await notices(id); expect(received).toHaveLength(1); expect(received[0]!.onlineUrl).toBe(url);
    const [stored] = await sqlClient`SELECT message FROM user_notifications WHERE event_id=${id} AND dedupe_key LIKE 'participation-url:%'`;
    expect(stored.message).not.toContain(url);
  });

  for (const status of ["pending", "waitlisted", "cancelled", "no_show"]) test(`${status} registrations cannot obtain URLs`, async () => {
    const id = await event(); await register(id, attendee, status);
    expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBeNull();
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
    expect(await notices(id)).toHaveLength(0);
  });

  test("checked-in attendees retain access during a multi-day event", async () => {
    const id = await event(-48, 12); await register(id, attendee, "checked_in");
    expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBe(url);
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(1);
  });

  test("guests, unrelated accounts and public-list routes cannot obtain a participant URL", async () => {
    const id = await event(); await register(id);
    for (const accessToken of [undefined, waiterToken, ownerToken])
      expect((await call(`/events/${id}`, accessToken)).body.data.onlineUrl).toBeNull();
    expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBe(url);
    await call(`/me/saved-events/${id}`, token, "PUT");
    for (const path of ["/events?keyword=URL%20Release", "/me/saved-events", "/me/registrations", "/me/recommended-events"])
      expect(JSON.stringify((await call(path, token)).body)).not.toContain(url);
    expect(await notices(id, waiterToken)).toHaveLength(0);
  });

  test("offline events never deliver an online URL even with stale stored URL data", async () => {
    const id = await event(); await register(id);
    await sqlClient`UPDATE events SET format='offline' WHERE id=${id}`;
    expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBeNull();
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
  });

  test("late confirmation notifies immediately; cancellation revokes old notices and reapplication notifies again", async () => {
    const id = await event();
    expect((await call(`/events/${id}/registrations`, token, "POST", {})).status).toBe(201);
    expect(await notices(id)).toHaveLength(1);
    expect((await call(`/events/${id}/registration`, token, "DELETE")).status).toBe(200);
    expect((await notices(id))[0]!.onlineUrl).toBeNull();
    expect((await call(`/events/${id}/registrations`, token, "POST", {})).status).toBe(201);
    expect(await notices(id)).toHaveLength(2);
  });

  test("waitlist promotion sends a URL notice within the release window", async () => {
    const id = await event(2, 3, 1); await register(id); await register(id, waiter, "waitlisted");
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(1);
    expect(await notices(id, waiterToken)).toHaveLength(0);
    await call(`/events/${id}/registration`, token, "DELETE");
    const promoted = await notices(id, waiterToken); expect(promoted).toHaveLength(1); expect(promoted[0]!.onlineUrl).toBe(url);
  });

  test("event cancellation, rescheduling, private visibility, completion and inactive organizers revoke old notice links", async () => {
    const id = await event(); await register(id); await generateParticipationUrlNotifications({ eventId: id });
    for (const status of ["cancelled", "completed", "draft"]) {
      await sqlClient`UPDATE events SET status=${status} WHERE id=${id}`;
      expect((await notices(id))[0]!.onlineUrl).toBeNull();
      expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
    }
    await sqlClient`UPDATE events SET status='published',visibility='private' WHERE id=${id}`;
    expect((await notices(id))[0]!.onlineUrl).toBeNull();
    await sqlClient`UPDATE events SET visibility='public',start_at=now()+interval '48 hours',end_at=now()+interval '49 hours' WHERE id=${id}`;
    expect((await notices(id))[0]!.onlineUrl).toBeNull();
    await sqlClient`UPDATE events SET start_at=now()-interval '3 hours',end_at=now()-interval '1 hour' WHERE id=${id}`;
    expect((await notices(id))[0]!.onlineUrl).toBeNull();
    expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBeNull();
    await sqlClient`UPDATE events SET start_at=now()+interval '2 hours',end_at=now()+interval '3 hours' WHERE id=${id}`;
    try {
      await sqlClient`UPDATE organizers SET status='suspended' WHERE id=${organizer}`;
      expect((await notices(id))[0]!.onlineUrl).toBeNull();
    } finally { await sqlClient`UPDATE organizers SET status='active' WHERE id=${organizer}`; }
  });

  test("changed URLs send one updated notice and old notices resolve only to the current URL", async () => {
    const id = await event(); await register(id); await generateParticipationUrlNotifications({ eventId: id });
    const updated = "https://example.test/updated-room";
    await sqlClient`UPDATE events SET online_url=${updated} WHERE id=${id}`;
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(1);
    expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
    expect((await notices(id)).every(n => n.onlineUrl === updated)).toBe(true);
  });

  test("notification settings are respected without removing confirmed detail access", async () => {
    const id = await event(); await register(id);
    try {
      await sqlClient`INSERT INTO user_notification_settings(user_id,event_reminders) VALUES(${attendee},false) ON CONFLICT(user_id) DO UPDATE SET event_reminders=false`;
      expect(await generateParticipationUrlNotifications({ eventId: id })).toBe(0);
      expect((await call(`/events/${id}`, token)).body.data.onlineUrl).toBe(url);
    } finally { await sqlClient`UPDATE user_notification_settings SET event_reminders=true WHERE user_id=${attendee}`; }
  });

  test("rolled back business actions cannot leave URL notifications", async () => {
    const id = await event(); await register(id);
    await expect(sqlClient.begin(async tx => { await generateParticipationUrlNotifications({ executor: tx, eventId: id }); throw Error("rollback"); })).rejects.toThrow("rollback");
    expect(await notices(id)).toHaveLength(0);
  });
});
