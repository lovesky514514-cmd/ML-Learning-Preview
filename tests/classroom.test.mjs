import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
execFileSync(process.execPath,["cloudflare/build.mjs","--api-only"],{cwd:new URL("../",import.meta.url)});
const {default:worker}=await import("../cloudflare/worker.mjs");
const catalog=JSON.parse(readFileSync(new URL("../cloudflare/.generated/catalog.json",import.meta.url)));
const roster=JSON.parse(process.env.ML_TEST_ROSTER||'[{"role":"student","id":"123456","name":"示例学生"},{"role":"teacher","id":"999","name":"示例教师"},{"role":"student","id":"5678A09","name":"示例同学"}]');
const student=roster.find(a=>a.role==="student"),teacher=roster.find(a=>a.role==="teacher");
const question=catalog.courses[0].chapters[0].units[0].questions[0];
const origin="https://classroom.test";
function environment(){
  // 用 Node SQLite 重现 D1 的语句及事务接口；部署之后还需实际 Worker 验证。
  const db=new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../cloudflare/migrations/0001_accounts.sql",import.meta.url),"utf8"));
  const DB={prepare(sql){const stmt=db.prepare(sql);return {
    bind(...args){return this.wrap(args);},
    wrap(args){return {first:async()=>stmt.get(...args)??null,run:async()=>stmt.run(...args),all:async()=>({results:stmt.all(...args)})};}
  };},async batch(items){db.exec("BEGIN");try{const results=[];for(const item of items)results.push(await item.run());db.exec("COMMIT");return results;}catch(e){db.exec("ROLLBACK");throw e;}}};
  return {DB,DEMO_MODE:"1",DEMO_ROSTER:JSON.stringify(roster)};
}
async function call(env,path,body,session,override={}) {
  const headers={...(session?{Cookie:session.cookie,"X-Course-Csrf":session.csrf}:{}),...(body!==undefined?{"Content-Type":"application/json",Origin:origin,"X-Course-Request":"1"}:{}),...override};
  const response=await worker.fetch(new Request(origin+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
  return {status:response.status,data:await response.json(),cookie:response.headers.get("Set-Cookie")};
}
async function login(env,a){
  const r=await call(env,"/api/login",a);
  assert.equal(r.status,200);assert.match(r.cookie,/Secure; HttpOnly; SameSite=Strict/);
  assert.equal(r.data.account.id,a.id);
  return {cookie:r.cookie.split(";")[0],csrf:r.data.account.csrf};
}
const event=(overrides={})=>({event_id:crypto.randomUUID(),question:question.id,version:question.version,answer:question.answer,assistance:0,...overrides});
test("登录、白名单与角色隔离",async()=>{
  const env=environment();
  assert.equal((await call(env,"/api/session")).data.account,null);
  assert.equal((await call(env,"/api/login",{...student,name:"错误姓名"})).status,401);
  assert.equal((await call(env,"/api/login",{...student,role:"teacher"})).status,401);
  const s=await login(env,student),t=await login(env,teacher);
  assert.equal((await call(env,"/api/teacher/students",undefined,s)).status,403);
  assert.equal((await call(env,"/api/state",undefined,t)).status,403);
  assert.equal((await call(env,"/api/attempt",event(),t)).status,403);
  assert.equal((await call(env,"/api/teacher/students")).status,401);
  assert.equal((await call({...env,DEMO_ROSTER:undefined},"/api/session")).status,503);
  assert.equal((await call(env,"/api/exams",undefined,s)).status,403);
});
test("服务器判分、重复事件、错题持续保存、答案查看及教师汇总",async()=>{
  const env=environment(),s=await login(env,student),t=await login(env,teacher);
  const wrong=event({answer:(question.answer+1)%question.options.length,correct:true,student_id:"other"});
  assert.equal((await call(env,"/api/attempt",wrong,s)).status,200);
  assert.equal((await call(env,"/api/attempt",wrong,s)).status,200);
  assert.equal((await call(env,"/api/attempt",event(),s)).status,200);
  let state=(await call(env,"/api/state",undefined,s)).data;
  assert.equal(state.mastery[question.id].attempts,2);
  assert.equal(state.mastery[question.id].correct,1);
  assert.equal(state.firstAttempts[question.id].correct,false);
  assert.equal(state.wrongbook[question.id].active,true);
  assert.equal((await call(env,"/api/exposure",event(),s)).status,200);
  assert.equal((await call(env,"/api/wrongbook",event({action:"remove"}),s)).status,200);
  state=(await call(env,"/api/state",undefined,s)).data;
  assert.equal(state.wrongbook[question.id].active,false);
  assert.equal((await call(env,"/api/wrongbook",event({action:"add"}),s)).status,200);
  const r=await call(env,"/api/teacher/students",undefined,t);
  assert.equal(r.status,200);const summary=r.data.students[0];
  assert.equal(summary.name,student.name);assert.equal(summary.id,student.id);
  assert.equal(summary.attempts,2);assert.equal(summary.accuracy,.5);assert.equal(summary.first,1);
  assert.equal(summary.independent,0);assert.equal(summary.wrongbook,1);assert.equal(summary.exposures,1);assert.equal(summary.total,catalog.courses[0].chapters.filter(ch=>ch.enabled).reduce((n,ch)=>n+ch.units.length,0));
  assert.equal(summary.recent.length,3);
  const s2=await login(env,student);
  state=(await call(env,"/api/state",undefined,s2)).data;
  assert.equal(state.mastery[question.id].attempts,2);assert.equal(state.exposures[question.id],1);
});
test("CSRF、跨站提交、无效答案、退出会话",async()=>{
  const env=environment(),s=await login(env,student);
  assert.equal((await call(env,"/api/attempt",event(),s,{"X-Course-Csrf":"wrong"})).status,403);
  assert.equal((await call(env,"/api/attempt",event(),s,{Origin:"https://foreign.test"})).status,403);
  assert.equal((await call(env,"/api/attempt",event({answer:999}),s)).status,400);
  assert.equal((await call(env,"/api/attempt",event({assistance:4}),s)).status,400);
  assert.equal((await call(env,"/api/logout",{},s)).status,200);
  assert.equal((await call(env,"/api/state",undefined,s)).status,401);
});
test("错误登录尝试频率限制",async()=>{
  const env=environment();
  for(let i=0;i<12;i++)assert.equal((await call(env,"/api/login",{...student,name:"错误"})).status,401);
  assert.equal((await call(env,"/api/login",student)).status,429);
});

// 字母学号允许输入小写，但服务器统一使用名单中的大写编号。
test("字母数字学号登录及学生记录隔离",async()=>{
  const env=environment(), other=roster.find(a=>a.role==="student"&&/[A-Z]/.test(a.id));
  assert(other,"测试名单需要包含字母学号");
  const r=await call(env,"/api/login",{...other,id:other.id.toLowerCase()});
  assert.equal(r.status,200);
  assert.equal(r.data.account.id,other.id);
  const o={cookie:r.cookie.split(";")[0],csrf:r.data.account.csrf};
  const s=await login(env,student),t=await login(env,teacher);
  assert.equal((await call(env,"/api/attempt",event(),o)).status,200);
  assert.equal(Object.keys((await call(env,"/api/state",undefined,s)).data.mastery).length,0);
  const summaries=(await call(env,"/api/teacher/students",undefined,t)).data.students;
  assert.equal(summaries.find(x=>x.id===other.id).attempts,1);
  assert.equal(summaries.find(x=>x.id===student.id).attempts,0);
});
