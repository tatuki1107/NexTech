import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { sqlClient } from "../src/db";
import { createAccessToken } from "../src/lib/auth";
import { getEventAvailability } from "../../../Frontend/app/(participant)/_lib/event-availability";
import { getEventActionPolicy } from "../../../Frontend/app/(participant)/_lib/event-action";

const app = createApp();
const prefix = crypto.randomUUID();
const results: {id:string;title:string;status:string;observations:Record<string,unknown>;error?:string}[]=[];
let owner: string, participant: string, ownerToken: string, participantToken: string, org: string, category: string;
const displayName = "Display-" + prefix;
async function call(path:string,method="GET",body?:unknown,token?:string){
  const response=await app.handle(new Request("http://localhost/api/v1"+path,{
    method,headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},
    body:body===undefined?undefined:JSON.stringify(body),
  }));
  return {status:response.status,body:response.status===204?null:await response.json()};
}
async function create(extra:Record<string,unknown>={}){
  const response=await call(`/organizers/${org}/events`,"POST",{
    title:"Review "+crypto.randomUUID(),description:"Synthetic fixture",categoryId:category,format:"offline",venueName:"Hall",
    startAt:"2099-02-01T00:00:00Z",endAt:"2099-02-01T01:00:00Z",capacity:10,...extra,
  },ownerToken);
  expect(response.status).toBe(201);
  return response.body.data;
}
async function publish(id:string){
  const response=await call(`/events/${id}/status`,"PATCH",{status:"published"},ownerToken);
  expect(response.status).toBe(200);
}
function scenario(title:string,run:(observations:Record<string,unknown>)=>Promise<void>){
  const row={id:"UR-"+String(results.length+1).padStart(2,"0"),title,status:"未実行",observations:{}};
  results.push(row);
  test(`[${row.id}] ${title}`,async()=>{
    try{await run(row.observations);row.status="PASS";}
    catch(error){Object.assign(row,{status:"FAIL",error:error instanceof Error?error.message:String(error)});throw error;}
  });
}
describe.skipIf(process.env.RUN_DB_TESTS!=="1")("unexpected-behavior investigation",()=>{
  beforeAll(async()=>{
    const [first]=await sqlClient`INSERT INTO users(email,password_hash,display_name) VALUES(${"owner-"+prefix+"@example.test"},'unused','Review owner') RETURNING id`;
    const [second]=await sqlClient`INSERT INTO users(email,password_hash,display_name,full_name,profile_text) VALUES(${"participant-"+prefix+"@example.test"},'unused','Review participant','Review name','Private text') RETURNING id`;
    owner=String(first.id);participant=String(second.id);
    ownerToken=await createAccessToken(owner);participantToken=await createAccessToken(participant);
    const [organization]=await sqlClient`INSERT INTO organizers(owner_user_id,name,display_name,slug) VALUES(${owner},${"Internal-"+prefix},${displayName},${"review-"+prefix}) RETURNING id`;
    const [cat]=await sqlClient`INSERT INTO categories(name,slug) VALUES('Review',${"review-"+prefix}) RETURNING id`;
    org=String(organization.id);category=String(cat.id);
  });
  afterAll(()=>console.log("REVIEW_OBSERVATIONS="+JSON.stringify(results)));

  scenario("開催後に受付開始する不正な日程を公開しない",async observations=>{
    const response=await call(`/organizers/${org}/events`,"POST",{
      title:"Invalid opening",startAt:"2099-02-01T00:00:00Z",endAt:"2099-02-01T01:00:00Z",
      applicationStartAt:"2099-02-02T00:00:00Z",applicationDeadline:null,
    },ownerToken);
    observations.publishStatus=response.status;
    observations.opening="2099-02-02";observations.start="2099-02-01";
    expect(response.status).toBe(422);
  });
  scenario("開催終了済みイベントの受付を拒否",async observations=>{
    const target=await create();await publish(target.id);
    const registration=await call(`/events/${target.id}/registrations`,"POST",{},participantToken);
    expect(registration.status).toBe(201);
    const id=registration.body.data.registrationId;
    await sqlClient`UPDATE events SET start_at='2020-01-01T00:00:00Z',end_at='2020-01-01T01:00:00Z' WHERE id=${target.id}`;
    const response=await call(`/events/${target.id}/registrations/${id}/check-in`,"POST",{},ownerToken);
    observations.checkinStatus=response.status;
    observations.registrationStatus=response.body.data?.status;
    expect(response.status).toBe(422);
  });
  scenario("一覧に表示される主催者名でAPI検索できる",async observations=>{
    const target=await create();await publish(target.id);
    const base=await call(`/events?organizerId=${org}`);
    expect(base.body.data.some((row:{id:string})=>row.id===target.id)).toBe(true);
    expect(base.body.data.find((row:{id:string})=>row.id===target.id).organizer.name).toBe(displayName);
    const keyword=await call("/events?keyword="+encodeURIComponent(displayName));
    const organizer=await call("/events?organizerName="+encodeURIComponent(displayName));
    observations.keywordTotal=keyword.body.pagination.total;
    observations.organizerNameTotal=organizer.body.pagination.total;
    expect(keyword.body.data.some((row:{id:string})=>row.id===target.id)).toBe(true);
    expect(organizer.body.data.some((row:{id:string})=>row.id===target.id)).toBe(true);
  });
  scenario("保存後に中止されたイベントを受付中と表示しない",async observations=>{
    const target=await create();await publish(target.id);
    expect((await call(`/me/saved-events/${target.id}`,"PUT",undefined,participantToken)).status).toBe(204);
    expect((await call(`/events/${target.id}/status`,"PATCH",{status:"cancelled"},ownerToken)).status).toBe(200);
    const saved=await call("/me/saved-events?view=upcoming","GET",undefined,participantToken);
    const row=saved.body.data.find((item:{id:string})=>item.id===target.id);
    expect(row).toBeDefined();
    observations.savedStatus=row.status;
    observations.cardLabel=getEventAvailability(row,Date.now());
    observations.detailStatus=(await call(`/events/${target.id}`,"GET",undefined,participantToken)).status;
    expect(observations.cardLabel).not.toBe("open");
  });
  scenario("開催完了扱いの申込に取消可能な表示を出さない",async observations=>{
    const target=await create();await publish(target.id);
    expect((await call(`/events/${target.id}/registrations`,"POST",{},participantToken)).status).toBe(201);
    expect((await call(`/events/${target.id}/status`,"PATCH",{status:"completed"},ownerToken)).status).toBe(200);
    const history=await call("/me/registrations","GET",undefined,participantToken);
    const entry=history.body.data.find((row:{eventId:string})=>row.eventId===target.id);
    const policy=getEventActionPolicy({...entry.event,id:target.id,effectiveStartAt:entry.effectiveStartAt,registrationStatus:entry.status,isArchived:true,
      description:"History",categoryName:"Review",organizerName:displayName,applicationDeadline:null,applicationCount:1,seatsLeft:9},Date.now());
    const cancelled=await call(`/events/${target.id}/registration`,"DELETE",undefined,participantToken);
    observations.uiPolicy=policy;observations.cancelStatus=cancelled.status;
    expect(cancelled.status).toBe(422);
    expect(policy.kind!=="cancel"||Boolean(policy.disabledReason)).toBe(true);
  });
  scenario("空白だけの表示名を拒否",async observations=>{
    const result=await call("/me","PATCH",{displayName:"   "},participantToken);
    observations.updateStatus=result.status;
    observations.blankNameSaved=result.body.data?.displayName?.trim()==="";
    expect(result.status).toBe(400);
  });
  scenario("通常の公開と参加申込が成功",async observations=>{
    const target=await create();await publish(target.id);
    const applied=await call(`/events/${target.id}/registrations`,"POST",{},participantToken);
    observations.status=applied.status;observations.registration=applied.body.data?.status;
    expect(applied.status).toBe(201);expect(applied.body.data.status).toBe("confirmed");
  });
  scenario("開催終了が開始より前の場合は保存を拒否",async observations=>{
    const result=await call(`/organizers/${org}/events`,"POST",{title:"Invalid dates",startAt:"2099-02-02T00:00:00Z",endAt:"2099-02-01T00:00:00Z"},ownerToken);
    observations.status=result.status;expect(result.status).toBe(422);
  });
  scenario("公開範囲を非公開にすると主催者へ自己紹介を渡さない",async observations=>{
    const target=await create();await publish(target.id);
    await call("/me/privacy-settings","PATCH",{profileAudience:"private",personalizeRecommendations:false,improveService:false},participantToken);
    await call(`/events/${target.id}/registrations`,"POST",{},participantToken);
    const result=await call(`/events/${target.id}/registrations`,"GET",undefined,ownerToken);
    const row=result.body.data.find((entry:{user:{id:string}})=>entry.user.id===participant);
    observations.profileText=row.user.profileText;expect(row.user.profileText).toBeNull();
  });
  scenario("受付開始前の申込をAPIでも拒否",async observations=>{
    const target=await create({applicationStartAt:"2099-01-01T00:00:00Z"});await publish(target.id);
    const result=await call(`/events/${target.id}/registrations`,"POST",{},participantToken);
    observations.status=result.status;expect(result.status).toBe(410);
  });
  scenario("受付開始と開催開始が同時の場合も申込不能な日程を拒否",async observations=>{
    const result=await call(`/organizers/${org}/events`,"POST",{title:"No opening window",startAt:"2099-02-01T00:00:00Z",endAt:"2099-02-01T01:00:00Z",applicationStartAt:"2099-02-01T00:00:00Z"},ownerToken);
    observations.status=result.status;expect(result.status).toBe(422);
  });
  scenario("開催中の保存イベントを開催済みへ移さない",async observations=>{
    const target=await create();await publish(target.id);
    await call(`/me/saved-events/${target.id}`,"PUT",undefined,participantToken);
    const now=Date.now();
    await sqlClient`UPDATE events SET start_at=${new Date(now-3600000)},end_at=${new Date(now+3600000)} WHERE id=${target.id}`;
    const past=await call("/me/saved-events?view=past","GET",undefined,participantToken);
    const upcoming=await call("/me/saved-events?view=upcoming","GET",undefined,participantToken);
    observations.inPast=past.body.data.some((row:{id:string})=>row.id===target.id);
    expect(observations.inPast).toBe(false);
    expect(upcoming.body.data.some((row:{id:string})=>row.id===target.id)).toBe(true);
  });
  scenario("表示名は新規登録でも空白を拒否して通常名を正規化",async observations=>{
    const blank=await call("/auth/signup","POST",{email:`blank-${prefix}@example.test`,password:"synthetic-review-password",displayName:"  "});
    expect(blank.status).toBe(400);
    const updated=await call("/me","PATCH",{displayName:"  Normal Name  "},participantToken);
    observations.normalized=updated.body.data.displayName;expect(updated.body.data.displayName).toBe("Normal Name");
  });
  scenario("同じ通報の再送を数えず異なる13件目を制限",async observations=>{
    const target=await create();await publish(target.id);
    const ids=Array.from({length:13},()=>crypto.randomUUID());
    for(const requestId of ids.slice(0,12)){
      expect((await call(`/events/${target.id}/reports`,"POST",{requestId,reason:"other"},participantToken)).status).toBe(201);
    }
    const over=await call(`/events/${target.id}/reports`,"POST",{requestId:ids[12],reason:"other"},participantToken);
    observations.thirteenthStatus=over.status;expect(over.status).toBe(429);
    expect((await call(`/events/${target.id}/reports`,"POST",{requestId:ids[0],reason:"other"},participantToken)).status).toBe(201);
    const [stored]=await sqlClient`SELECT count(*)::int AS count FROM event_reports WHERE event_id=${target.id}`;
    expect(stored.count).toBe(12);
  });
  scenario("変更した公開済みイベントの不正な受付開始を拒否して元の日程を維持",async observations=>{
    const target=await create();await publish(target.id);
    const [before]=await sqlClient`SELECT version,application_start_at FROM events WHERE id=${target.id}`;
    const changed=await call(`/events/${target.id}`,"PATCH",{expectedVersion:before.version,applicationStartAt:"2099-02-02T00:00:00Z"},ownerToken);
    observations.status=changed.status;expect(changed.status).toBe(422);
    const [after]=await sqlClient`SELECT version,application_start_at FROM events WHERE id=${target.id}`;
    expect(after).toEqual(before);
  });

  scenario("参加履歴も公開一覧と同じ主催者表示名を返す",async observations=>{
    const target=await create();await publish(target.id);
    expect((await call(`/events/${target.id}/registrations`,"POST",{},participantToken)).status).toBe(201);
    const history=await call("/me/registrations","GET",undefined,participantToken);
    const row=history.body.data.find((item:{eventId:string})=>item.eventId===target.id);
    observations.organizerName=row.event.organizer.name;
    expect(row.event.organizer.name).toBe(displayName);
  });

});
