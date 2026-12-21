import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { sqlClient } from "../src/db";
import { createAccessToken, createRefreshSession, hashToken, randomToken, rotateRefreshSession } from "../src/lib/auth";

type Actor = { id: string; token: string; email: string };
type Result = { id: string; title: string; reason: string; status: string; observations: Record<string, unknown>; error?: string };
const results: Result[] = [];
const app = createApp();
const suffix = crypto.randomUUID();
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2XkAAAAASUVORK5CYII=";
let actors: Actor[] = [], org: string, category: string;

async function call(path: string, actor: Actor, method = "GET", body?: unknown) {
  const response = await app.handle(new Request("http://localhost/api/v1" + path, {
    method, headers: { authorization: "Bearer " + actor.token, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}
async function event(capacity = 3, image = false) {
  const created = await call(`/organizers/${org}/events`, actors[0], "POST", {
    title: "Breakage fixture " + crypto.randomUUID(), description: "Isolated synthetic fixture", categoryId: category,
    format: "offline", venueName: "Test Hall", startAt: "2099-01-03T00:00:00Z", endAt: "2099-01-03T01:00:00Z",
    capacity, waitlistEnabled: true, ...(image ? { imageBase64: png } : {}),
  });
  expect(created.status).toBe(201);
  const published = await call(`/events/${created.body.data.id}/status`, actors[0], "PATCH", { status: "published" });
  expect(published.status).toBe(200);
  return published.body.data as { id: string; version: number; title: string };
}
function scenario(title: string, reason: string, run: (observations: Record<string, unknown>) => Promise<void>) {
  const result: Result = { id: "BR-" + String(results.length + 1).padStart(2, "0"), title, reason, status: "未実行", observations: {} };
  results.push(result);
  test(`[${result.id}] ${title}`, async () => {
    try {
      await run(result.observations);
      result.status = "PASS";
    } catch (error) {
      result.status = "FAIL";
      result.error = error instanceof Error ? error.message : String(error);
      throw error;
    }
  });
}

describe.skipIf(process.env.RUN_DB_TESTS !== "1" || process.env.RUN_BREAK_TESTS !== "1")("destructive-condition tests on disposable fixtures", () => {
  beforeAll(async () => {
    const passwordHash = await Bun.password.hash("isolated-breakage-fixture-password");
    for (let index = 0; index < 35; index++) {
      const email = `break-${suffix}-${index}@example.test`;
      const [row] = await sqlClient`INSERT INTO users(email,password_hash,display_name) VALUES(${email},${passwordHash},'Breakage fixture') RETURNING id`;
      actors.push({ id: String(row.id), email, token: await createAccessToken(String(row.id)) });
    }
    const [organization] = await sqlClient`INSERT INTO organizers(owner_user_id,name,slug) VALUES(${actors[0].id},'Breakage organization',${"break-"+suffix}) RETURNING id`;
    const [cat] = await sqlClient`INSERT INTO categories(name,slug) VALUES('Breakage category',${"break-"+suffix}) RETURNING id`;
    org = String(organization.id);
    category = String(cat.id);
  });
  afterAll(() => console.log("BREAK_CASE_RESULTS=" + JSON.stringify(results)));

  scenario("定員3枠へ30人が同時申込", "定員超過と待機列の重複を競合状態で検出するため。", async observations => {
    const target = await event(3);
    const responses = await Promise.all(actors.slice(1,31).map(actor => call(`/events/${target.id}/registrations`, actor, "POST", {})));
    observations.statuses = responses.map(row => row.status);
    const rows = await sqlClient<{user_id:string;status:string;waitlist_position:number|null}[]>`SELECT user_id,status,waitlist_position FROM registrations WHERE event_id=${target.id}`;
    observations.confirmed = rows.filter(row=>row.status === "confirmed").length;
    observations.waitlisted = rows.filter(row=>row.status === "waitlisted").length;
    expect(responses.every(row=>row.status === 201)).toBe(true);
    expect(rows).toHaveLength(30);
    expect(observations.confirmed).toBe(3);
    expect(observations.waitlisted).toBe(27);
    expect(new Set(rows.map(row=>row.user_id)).size).toBe(30);
    expect(new Set(rows.filter(row=>row.status === "waitlisted").map(row=>row.waitlist_position)).size).toBe(27);
  });

  scenario("同一利用者が申込を20連打", "二重申込と二重の状態履歴を防げるか確認するため。", async observations => {
    const target = await event();
    const responses = await Promise.all(Array.from({length:20},()=>call(`/events/${target.id}/registrations`, actors[33], "POST", {})));
    observations.statuses = responses.map(row=>row.status).sort();
    expect(responses.filter(row=>row.status === 201)).toHaveLength(1);
    expect(responses.filter(row=>row.status === 409)).toHaveLength(19);
    const rows = await sqlClient`SELECT id FROM registrations WHERE event_id=${target.id} AND user_id=${actors[33].id}`;
    expect(rows).toHaveLength(1);
    const [history] = await sqlClient`SELECT count(*)::int AS count FROM registration_status_histories WHERE registration_id=${rows[0].id}`;
    expect(history.count).toBe(1);
  });

  scenario("参加取消と主催者受付を同時実行・5回", "受付済みと取消済みが同時に成立する矛盾を検出するため。", async observations => {
    const states = [];
    for (let round = 0; round < 5; round++) {
      const target = await event();
      const applied = await call(`/events/${target.id}/registrations`, actors[34], "POST", {});
      const id = applied.body.data.registrationId;
      const operations = [
        () => call(`/events/${target.id}/registration`, actors[34], "DELETE"),
        () => call(`/events/${target.id}/registrations/${id}/check-in`, actors[0], "POST", {}),
      ];
      if (round % 2 === 1) operations.reverse();
      const responses = await Promise.all(operations.map(operation => operation()));
      expect(responses.map(row=>row.status).sort()).toEqual([200,422]);
      const [row] = await sqlClient`SELECT status,checked_in_at,cancelled_at FROM registrations WHERE id=${id}`;
      expect(["checked_in","cancelled"]).toContain(row.status);
      if (row.status === "checked_in") { expect(row.checked_in_at).not.toBeNull(); expect(row.cancelled_at).toBeNull(); }
      else { expect(row.cancelled_at).not.toBeNull(); expect(row.checked_in_at).toBeNull(); }
      states.push(row.status);
    }
    observations.finalStates = states;
  });

  scenario("編集の途中でDB制約違反を発生", "タイトル、版番号、画像、変更履歴が部分的に保存されないことを確認するため。", async observations => {
    const target = await event(3,true);
    const [before] = await sqlClient`SELECT title,version FROM events WHERE id=${target.id}`;
    const [historyBefore] = await sqlClient`SELECT count(*)::int AS count FROM event_change_logs WHERE event_id=${target.id}`;
    const failed = await call(`/events/${target.id}`, actors[0], "PATCH", {
      expectedVersion: target.version, title: "Must roll back", imageBase64: null, tagIds: [crypto.randomUUID()],
    });
    observations.status = failed.status;
    expect(failed.status).toBe(422);
    const [after] = await sqlClient`SELECT title,version FROM events WHERE id=${target.id}`;
    const [historyAfter] = await sqlClient`SELECT count(*)::int AS count FROM event_change_logs WHERE event_id=${target.id}`;
    const image = await sqlClient`SELECT 1 FROM event_images WHERE event_id=${target.id}`;
    expect(after).toEqual(before);
    expect(historyAfter.count).toBe(historyBefore.count);
    expect(image).toHaveLength(1);
  });

  scenario("同じ版に20件の編集を同時送信", "最後の書き込みが他の編集を消す競合を検出するため。", async observations => {
    const target = await event();
    const responses = await Promise.all(Array.from({length:20},(_,index)=>call(`/events/${target.id}`,actors[0],"PATCH",{expectedVersion:target.version,title:"Concurrent edit "+index})));
    observations.success = responses.filter(row=>row.status === 200).length;
    observations.conflict = responses.filter(row=>row.status === 409).length;
    expect(observations.success).toBe(1);
    expect(observations.conflict).toBe(19);
    const winner = responses.find(row=>row.status === 200)!;
    const [stored] = await sqlClient`SELECT title,version FROM events WHERE id=${target.id}`;
    expect(stored.title).toBe(winner.body.data.title);
    expect(stored.version).toBe(target.version+1);
  });

  scenario("再設定リンクを10回同時使用", "一回限りのトークンが競合時にも二重使用されないか確認するため。", async observations => {
    const actor = actors[31], token = randomToken(), hash = await hashToken(token);
    await sqlClient`INSERT INTO account_password_resets(user_id,token_hash,expires_at) VALUES(${actor.id},${hash},now()+interval '5 minutes')`;
    const responses = await Promise.all(Array.from({length:10},()=>call("/auth/password-reset/confirm",actor,"POST",{token,password:"changed-breakage-password"})));
    observations.statuses = responses.map(row=>row.status);
    expect(responses.filter(row=>row.status === 204)).toHaveLength(1);
    expect(responses.filter(row=>row.status === 422)).toHaveLength(9);
    const [user] = await sqlClient`SELECT credential_version FROM users WHERE id=${actor.id}`;
    expect(user.credential_version).toBe(1);
    expect((await call("/me",actor)).status).toBe(401);
  });

  scenario("再設定完了とセッション更新を競合させる", "パスワード変更後に古い認証情報が復活する競合を検出するため。", async observations => {
    const actor=actors[32], token=randomToken(), hash=await hashToken(token);
    const session=await createRefreshSession(actor.id);
    await sqlClient`INSERT INTO account_password_resets(user_id,token_hash,expires_at) VALUES(${actor.id},${hash},now()+interval '5 minutes')`;
    const [changed,rotation]=await Promise.all([
      call("/auth/password-reset/confirm",actor,"POST",{token,password:"changed-race-password"}),
      rotateRefreshSession(session.token).then(value=>({ok:true as const,value}),()=>({ok:false as const})),
    ]);
    expect(changed.status).toBe(204);
    observations.rotationSucceededBeforeReset = rotation.ok;
    expect((await call("/me",actor)).status).toBe(401);
    if(rotation.ok){
      expect((await call("/me",{...actor,token:rotation.value.accessToken})).status).toBe(401);
      await expect(rotateRefreshSession(rotation.value.token)).rejects.toThrow();
    }
    const [active] = await sqlClient`SELECT count(*)::int AS count FROM auth_sessions WHERE user_id=${actor.id} AND revoked_at IS NULL`;
    expect(active.count).toBe(0);
  });

  scenario("同じ招待を10回同時受諾", "所属・ロール・操作履歴の重複が発生しないか確認するため。", async observations => {
    const actor=actors[2],token=randomToken(),hash=await hashToken(token);
    const [invite]=await sqlClient`INSERT INTO organizer_invitations(organizer_id,email,member_role,token_hash,expires_at,delivered_at)
      VALUES(${org},${actor.email},'viewer',${hash},now()+interval '1 day',now()) RETURNING id`;
    const responses=await Promise.all(Array.from({length:10},()=>call("/organizer-invitations/accept",actor,"POST",{token})));
    observations.statuses=responses.map(row=>row.status);
    expect(responses.filter(row=>row.status === 200)).toHaveLength(1);
    expect(responses.filter(row=>row.status === 404)).toHaveLength(9);
    const members=await sqlClient`SELECT member_role FROM organizer_members WHERE organizer_id=${org} AND user_id=${actor.id}`;
    expect(members).toHaveLength(1);expect(members[0].member_role).toBe("viewer");
    const [stored]=await sqlClient`SELECT accepted_at FROM organizer_invitations WHERE id=${invite.id}`;
    expect(stored.accepted_at).not.toBeNull();
    const [logs] = await sqlClient`SELECT count(*)::int AS count FROM operation_logs
      WHERE actor_user_id=${actor.id} AND resource_id=${org} AND action='organizer.invitation_accepted'`;
    expect(logs.count).toBe(1);
  });

  scenario("DB書込遅延中に同じ通報を15回同時再送", "遅いDBで重複再送が新規通報として回数制限を消費し、受付済みなのにエラーになるか確認するため。", async observations => {
    const target=await event(),requestId=crypto.randomUUID();
    const trigger="break_report_"+suffix.replaceAll("-","");
    await sqlClient.unsafe(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id='${requestId}'::uuid THEN PERFORM pg_sleep(0.3); END IF; RETURN NEW; END $$`);
    await sqlClient.unsafe(`CREATE TRIGGER ${trigger} BEFORE INSERT ON event_reports FOR EACH ROW EXECUTE FUNCTION ${trigger}()`);
    try {
      const body={requestId,reason:"safety",details:"Concurrent retry fixture"};
      const responses=await Promise.all(Array.from({length:15},()=>call(`/events/${target.id}/reports`,actors[30],"POST",body)));
      observations.statuses=responses.map(row=>row.status);
      observations.success=responses.filter(row=>row.status===201).length;
      observations.rateLimited=responses.filter(row=>row.status===429).length;
      const [stored]=await sqlClient`SELECT count(*)::int AS count FROM event_reports WHERE id=${requestId}`;
      observations.storedReports=stored.count;
      expect(stored.count).toBe(1);
      const receipts=responses.filter(row=>row.status===201).map(row=>row.body.data.receiptNumber);
      expect(new Set(receipts).size).toBe(1);
      expect(responses.every(row=>row.status===201)).toBe(true);
    } finally {
      await sqlClient.unsafe(`DROP TRIGGER IF EXISTS ${trigger} ON event_reports`);
      await sqlClient.unsafe(`DROP FUNCTION IF EXISTS ${trigger}()`);
    }
  });

  scenario("同じ問い合わせを15回同時再送", "二度押しが集中した際の二重受付・重複メール・誤った回数制限を検出するため。", async observations => {
    const requestId=crypto.randomUUID();
    const body={requestId,category:"issue",email:`contact-${suffix}@example.test`,subject:"Concurrent delivery test",message:"Local receiver only"};
    const responses=await Promise.all(Array.from({length:15},()=>call("/support/contacts",actors[1],"POST",body)));
    observations.statuses=responses.map(row=>row.status);
    const [stored]=await sqlClient`SELECT count(*)::int AS count FROM support_contacts WHERE id=${requestId}`;
    const messages=await fetch("http://127.0.0.1:13254/messages").then(response=>response.json());
    observations.deliveries=messages.filter((message:{idempotencyKey?:string})=>message.idempotencyKey===requestId).length;
    expect(responses.every(row=>row.status===201)).toBe(true);
    expect(stored.count).toBe(1);
    expect(observations.deliveries).toBe(1);
  });
});
