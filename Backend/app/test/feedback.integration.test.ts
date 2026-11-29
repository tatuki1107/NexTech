
import { beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { sqlClient } from "../src/db";
import { createAccessToken, hashToken, randomToken } from "../src/lib/auth";

const app = createApp();
async function request(path: string, token?: string, method = "GET", body?: unknown) {
  return app.handle(new Request("http://localhost/api/v1" + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));
}

describe.skipIf(process.env.RUN_DB_TESTS !== "1")("event reports and invitation management", () => {
  let organizerId: string, eventId: string, ownerToken: string, participantToken: string, adminToken: string;
  const suffix = crypto.randomUUID();
  const participantEmail = "report-participant-" + suffix + "@example.test";

  beforeAll(async () => {
    const [owner] = await sqlClient`INSERT INTO users(email,password_hash,display_name)
      VALUES (${"owner-" + suffix + "@example.test"},'unused','Organizer') RETURNING id`;
    const [participant] = await sqlClient`INSERT INTO users(email,password_hash,display_name)
      VALUES (${participantEmail},'unused','Participant') RETURNING id`;
    const [admin] = await sqlClient`INSERT INTO users(email,password_hash,display_name)
      VALUES (${"admin-" + suffix + "@example.test"},'unused','Admin') RETURNING id`;
    await sqlClient`INSERT INTO user_roles(user_id,role_code) VALUES (${admin.id},'admin')`;
    [ownerToken, participantToken, adminToken] = await Promise.all([
      createAccessToken(String(owner.id)), createAccessToken(String(participant.id)), createAccessToken(String(admin.id)),
    ]);
    const [organizer] = await sqlClient`INSERT INTO organizers(owner_user_id,name,slug)
      VALUES (${owner.id},'Report test organizer',${suffix}) RETURNING id`;
    organizerId = String(organizer.id);
    const [category] = await sqlClient`INSERT INTO categories(name,slug) VALUES ('Report test',${suffix}) RETURNING id`;
    const [event] = await sqlClient`INSERT INTO events(organizer_id,created_by,category_id,title,description,format,venue_name,timezone,start_at,end_at,capacity,status)
      VALUES (${organizerId},${owner.id},${category.id},'Report test event','Description','offline','Hall','Asia/Tokyo',
        '2099-01-04T00:00:00Z','2099-01-04T01:00:00Z',12,'published') RETURNING id`;
    eventId = String(event.id);
  });

  test("creates one report for concurrent retries and scopes review to service administrators", async () => {
    const reportId = crypto.randomUUID();
    const body = { requestId: reportId, reason: "safety", details: "Test report" };
    const submitPath = "/events/" + eventId + "/reports";
    const adminPath = "/admin/event-reports/" + eventId;
    expect((await request(submitPath, undefined, "POST", body)).status).toBe(401);
    const responses = await Promise.all([
      request(submitPath, participantToken, "POST", body),
      request(submitPath, participantToken, "POST", body),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    const [first, retry] = await Promise.all(responses.map((response) => response.json()));
    expect(first.data.receiptNumber).toMatch(/^RPT-\d{4}-\d{4,}$/);
    expect(retry.data).toEqual(first.data);
    expect((await request(adminPath, ownerToken)).status).toBe(403);
    const list = await request(adminPath, adminToken).then((response) => response.json());
    expect(list.data.reports).toHaveLength(1);
    expect(list.data.reports[0].id).toBe(reportId);
    expect(list.data.reports[0].receiptNumber).toBe(first.data.receiptNumber);
    expect((await request(adminPath + "/" + reportId, adminToken, "PATCH", { status: "reviewed", note: " " })).status).toBe(400);
    expect((await request(adminPath + "/" + reportId, adminToken, "PATCH", { status: "reviewed", note: "Checked" })).status).toBe(204);
    const stored = await request(adminPath, adminToken).then((response) => response.json());
    expect(stored.data.reports[0].reviewNote).toBe("Checked");
  });

  test("revokes an invitation idempotently and prevents acceptance of its original token", async () => {
    const token = randomToken();
    const hash = await hashToken(token);
    const [invite] = await sqlClient`INSERT INTO organizer_invitations(organizer_id,email,member_role,token_hash,expires_at,delivered_at)
      VALUES (${organizerId},${participantEmail},'viewer',${hash},now()+interval '7 days',now()) RETURNING id`;
    const path = "/organizers/" + organizerId + "/invitations";
    expect((await request(path, participantToken)).status).toBe(403);
    expect((await request(path + "/" + invite.id, ownerToken, "DELETE")).status).toBe(204);
    expect((await request(path + "/" + invite.id, ownerToken, "DELETE")).status).toBe(204);
    expect((await request("/organizer-invitations/accept", participantToken, "POST", { token })).status).toBe(404);
    const result = await request(path + "?status=revoked", ownerToken).then((response) => response.json());
    expect(result.data.map((row: { id: string }) => row.id)).toContain(invite.id);
  });
});
