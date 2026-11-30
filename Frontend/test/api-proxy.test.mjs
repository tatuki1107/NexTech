import { test } from "node:test";
import assert from "node:assert/strict";
import { proxyParticipantApi, isParticipantEndpoint } from "../app/_lib/api-proxy.ts";
import { safeReturnTo } from "../app/(participant)/_lib/api.ts";
const origin = "http://localhost:13200";
const request = (path, method = "GET", headers = {}) => new Request(origin + "/api/v1/" + path, { method, headers: { origin, ...headers } });

test("participant proxy does not expose organizer/admin mutations or arbitrary upstream paths", async () => {
  for (const path of ["admin/events", "../auth/login", "events/http://example.test", "organizers"]) {
    assert.equal((await proxyParticipantApi(request(path, "POST"), path.split("/"), () => { throw Error("must not fetch"); })).status, 404);
  }
  assert.equal(isParticipantEndpoint("me/notifications/read-all", "PUT"), true);
  assert.equal(isParticipantEndpoint("auth/refresh", "GET"), false);
});

test("admin proxy passes console reads and authorization through to the backend", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const histories = ["events", "organizers", "registrations"].map((section) => `admin/${section}/${id}/history`);
  for (const path of ["admin/events", `admin/organizers/${id}`, `admin/registrations/${id}`, "admin/moderation-actions", "admin/analytics/monthly-participants", "admin/analytics/breakdown", ...histories]) {
    const response = await proxyParticipantApi(
      request(path + "?page=2", "GET", { cookie: "nextechAccessToken=console-token" }),
      path.split("/"),
      async (url, init) => {
        assert.equal(new URL(url).pathname, "/api/v1/" + path);
        assert.equal(new URL(url).search, "?page=2");
        assert.equal(new Headers(init.headers).get("authorization"), "Bearer console-token");
        return Response.json({ error: { message: "Forbidden" } }, { status: 403 });
      },
    );
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  }
  for (const [path, method] of [
    [`admin/events/${id}`, "DELETE"], ["admin/analytics/unknown", "GET"], ["admin/events/not-an-id", "GET"],
    [`admin/events/${id}/history`, "POST"], [`admin/events/${id}/history/extra`, "GET"],
  ]) {
    assert.equal((await proxyParticipantApi(
      request(path, method), path.split("/"), () => { throw Error("must not fetch"); },
    )).status, 404);
  }
});
test("admin writes require the same origin and only allow explicit console operations", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const [path, method, payload] of [
    [`admin/events/${id}/status`, "PATCH", { status: "draft", reason: "Test review" }],
    [`admin/organizers/${id}/status`, "PATCH", { status: "suspended", reason: "Test review" }],
    ["admin/reviews", "POST", { targetType: "event", targetId: id }],
  ]) {
    const headers = { origin, "content-type": "application/json", cookie: "nextechAccessToken=console-token" };
    const body = JSON.stringify(payload);
    const response = await proxyParticipantApi(new Request(origin + "/api/v1/" + path, { method, headers, body }), path.split("/"), async (url, init) => {
      assert.equal(new URL(url).pathname, "/api/v1/" + path);
      assert.equal(init.method, method);
      assert.equal(init.body, body);
      assert.equal(new Headers(init.headers).get("authorization"), "Bearer console-token");
      return Response.json({ data: {} }, { status: method === "POST" ? 201 : 200 });
    });
    assert.equal(response.status, method === "POST" ? 201 : 200);
    assert.equal((await proxyParticipantApi(request(path, method, { origin: "https://evil.example" }), path.split("/"), () => { throw Error("must not fetch"); })).status, 403);
  }
});
test("cookie-authenticated writes require the same origin including login/logout", async () => {
  for (const path of ["auth/login", "auth/logout", "me"]) {
    const method = path === "me" ? "PATCH" : "POST";
    for (const suppliedOrigin of ["https://evil.example", "null", ""]) {
      const response = await proxyParticipantApi(request(path, method, { origin: suppliedOrigin }), path.split("/"), () => { throw Error("must not fetch"); });
      assert.equal(response.status, 403);
    }
  }
});
test("login keeps access tokens out of JSON and sets an HttpOnly cookie while relaying refresh cookie", async () => {
  const response = await proxyParticipantApi(request("auth/login", "POST"), ["auth", "login"], async () => Response.json({ data: { accessToken: "header.payload.signature", expiresIn: 900, user: { id: "test-user" } } }, { headers: { "set-cookie": "nextechRefreshToken=test-refresh; HttpOnly; Path=/api/v1/auth; SameSite=Lax; Max-Age=2592000" } }));
  const payload = await response.json();
  assert.equal(payload.data.accessToken, undefined);
  assert.deepEqual(payload.data.user, { id: "test-user" });
  assert.match(response.headers.getSetCookie().find(cookie => cookie.startsWith("nextechAccessToken=")), /HttpOnly; SameSite=Lax; Max-Age=900/);
  assert.match(response.headers.getSetCookie().find(cookie => cookie.startsWith("nextechRefreshToken=")), /Path=\/api\/v1\/auth/);
  assert.match(response.headers.get("cache-control"), /no-store/);
});
test("login and refresh keep both cookies session-only for a non-persistent login", async () => {
  for (const action of ["login", "refresh"]) {
    const response = await proxyParticipantApi(request("auth/" + action, "POST"), ["auth", action], async () =>
      Response.json({ data: { accessToken: "header.payload.signature" } }, {
        headers: { "set-cookie": "nextechRefreshToken=test-refresh; HttpOnly; Path=/api/v1/auth; SameSite=Lax" },
      })
    );
    const cookies = response.headers.getSetCookie();
    assert.equal(response.status, 200);
    assert.equal(cookies.length, 2);
    assert.ok(cookies.every(cookie => /HttpOnly/.test(cookie) && !/;\s*(Max-Age|Expires)=/i.test(cookie)));
  }
});
test("same-origin writes use the external Host rather than the Next internal hostname", async () => {
  const req = new Request("http://localhost:13200/api/v1/auth/logout", { method: "POST", headers: { host: "127.0.0.1:13200", origin, "x-forwarded-host": "localhost:13200" } });
  assert.equal((await proxyParticipantApi(req, ["auth", "logout"], async () => new Response(null, { status: 204 }))).status, 403);
  req.headers.set("origin", "http://127.0.0.1:13200");
  assert.equal((await proxyParticipantApi(req, ["auth", "logout"], async () => new Response(null, { status: 204 }))).status, 204);
});
test("upstream headers come from scoped cookies, not caller-supplied Authorization", async () => {
  await proxyParticipantApi(request("me", "GET", { cookie: "nextechAccessToken=real-token; other=secret", authorization: "Bearer forged" }), ["me"], async (_url, init) => {
    assert.equal(init.headers.get("authorization"), "Bearer real-token");
    assert.equal(init.headers.get("cookie"), null);
    assert.equal(init.cache, "no-store");
    return Response.json({ data: { id: "test-user" } });
  });
});
test("refresh cookie is forwarded only to auth and access cookie is expired on logout", async () => {
  const response = await proxyParticipantApi(request("auth/logout", "POST", { cookie: "nextechRefreshToken=refresh-only; unrelated=private" }), ["auth", "logout"], async (_url, init) => {
    assert.equal(init.headers.get("cookie"), "nextechRefreshToken=refresh-only");
    return new Response(null, { status: 204 });
  });
  assert.equal(response.status, 204);
  assert.match(response.headers.get("set-cookie"), /nextechAccessToken=;.*Max-Age=0/);
});
test("upstream failures do not expose internal addresses or errors", async () => {
  const response = await proxyParticipantApi(request("events"), ["events"], async () => { throw Error("postgres://internal-secret"); });
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /postgres|internal-secret/);
});
test("post-login redirect only allows local paths", () => {
  for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/\nevil"]) assert.equal(safeReturnTo(value), "/mypage");
  assert.equal(safeReturnTo("/events/abc?from=search"), "/events/abc?from=search");
});
