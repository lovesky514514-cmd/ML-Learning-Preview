import catalog from "./.generated/catalog.json" with {type:"json"};
import Science from "./.generated/science.cjs";
import LearningState from "./.generated/state.cjs";
import QuizState from "./.generated/quiz-state.cjs";
import Curriculum from "./.generated/curriculum.cjs";

const units=catalog.courses.filter(c=>c.enabled).flatMap(c=>c.chapters.filter(ch=>ch.enabled).flatMap(ch=>ch.units));
const questions=new Map(units.flatMap(u=>u.questions.map(q=>[q.id,q])));
const COOKIE="__Host-ml_session", TTL=12*60*60*1000;
const encoder=new TextEncoder();
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const normalized=v=>typeof v==="string"?v.normalize("NFC").trim():"";
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{
  "Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin",...headers}});
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const key=a=>a.role+":"+a.id;

function roster(env) {
  // 只有明确启用测试模式才允许姓名+编号登录，名单不进入 Git 仓库。
  if(env.DEMO_MODE!=="1")fail(503,"测试账号系统未启用");
  let list;
  try { list=JSON.parse(env.DEMO_ROSTER); } catch { fail(503,"测试名单尚未配置"); }
  if(!Array.isArray(list)||!list.length||list.length>100||
    list.some(a=>!a||!["student","teacher"].includes(a.role)||typeof a.id!=="string"||!/^[A-Z0-9]{1,20}$/.test(a.id)||typeof a.name!=="string"||!a.name.trim()||a.name.length>40)||
    new Set(list.map(key)).size!==list.length)fail(503,"测试名单配置无效");
  return list;
}
function account(a,csrf) {
  return {id:a.id,name:a.name,role:a.role,csrf,demo:true};
}
async function session(request,env,list) {
  const token=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  if(!token||!/^[0-9a-f]{64}$/.test(token))return null;
  const digest=await hash(token);
  const row=await env.DB.prepare("SELECT account_key,csrf,expires_at FROM sessions WHERE token_hash=? AND expires_at>?").bind(digest,Date.now()).first();
  const actor=row&&list.find(a=>key(a)===row.account_key);
  return actor?{actor,csrf:row.csrf,digest}:null;
}
const cookie=(value,age)=>COOKIE+"="+value+"; Path=/; Max-Age="+age+"; Secure; HttpOnly; SameSite=Strict";
function guard(s,role) {
  if(!s)fail(401,"请先登录");
  if(role&&s.actor.role!==role)fail(403,"当前账号没有此权限");
  return s.actor;
}
async function body(request,url) {
  // 同源 POST、预检头和 CSRF 令牌共同防止跨站提交。
  if(request.headers.get("Origin")!==url.origin || request.headers.get("X-Course-Request")!=="1"||
    !request.headers.get("Content-Type")?.startsWith("application/json"))fail(403,"拒绝跨站请求");
  const size=Number(request.headers.get("Content-Length")||0);
  if(size>8192)fail(413,"请求过大");
  const data=await request.text();
  if(encoder.encode(data).length>8192)fail(413,"请求过大");
  try { const v=JSON.parse(data); if(!v||typeof v!=="object"||Array.isArray(v))throw Error(); return v; }
  catch { fail(400,"请求格式错误"); }
}
async function login(request,env,list,b,old) {
  const role=normalized(b.role), id=normalized(b.id).toUpperCase(), name=normalized(b.name);
  const now=Date.now(), windowStart=Math.floor(now/600000)*600000;
  // 按 Cloudflare 提供的来源地址限制猜测频率；不保存原始 IP。
  const bucket=await hash(request.headers.get("CF-Connecting-IP")||"local");
  const hits=await env.DB.prepare(`INSERT INTO login_limits(bucket,window_start,hits) VALUES(?,?,1)
    ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN window_start=excluded.window_start THEN hits+1 ELSE 1 END,
    window_start=excluded.window_start RETURNING hits`).bind(bucket,windowStart).first();
  if(hits.hits>12)fail(429,"尝试次数过多，请稍后重试");
  const a=list.find(x=>x.role===role&&x.id===id&&normalized(x.name)===name);
  if(!a)fail(401,"身份、编号或姓名不匹配");
  const token=random(), csrf=random(), digest=await hash(token);
  const batch=[env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now),
    env.DB.prepare("DELETE FROM login_limits WHERE window_start<?").bind(windowStart-600000),
    env.DB.prepare("INSERT INTO sessions(token_hash,account_key,csrf,expires_at) VALUES(?,?,?,?)").bind(digest,key(a),csrf,now+TTL)];
  if(old)batch.push(env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(old.digest));
  await env.DB.batch(batch);
  return json({account:account(a,csrf)},200,{"Set-Cookie":cookie(token,TTL/1000)});
}
async function history(env,a) {
  const rows=await env.DB.prepare("SELECT seq,question_id,version,kind,payload,created_at FROM learning_events WHERE student_key=? ORDER BY seq").bind(key(a)).all();
  const state=LearningState.empty(), recent=[];
  for(const row of rows.results) {
    const q=questions.get(row.question_id);
    if(!q||q.version!==row.version)continue;
    const p=JSON.parse(row.payload);
    if(row.kind==="wrongbook")LearningState.changeWrongbook(state.wrongbook,q.id,p.action,row.created_at);
    else {
      const exposed=row.kind==="exposure";
      const correct=!exposed&&Science.mark(q,p.answer);
      const first=!exposed&&!state.firstAttempts[q.id];
      LearningState.recordAttempt(state,q.id,p.answer,correct,p.assistance,exposed,row.created_at);
      recent.push({question:q.prompt,id:q.id,kind:row.kind,correct:exposed?null:correct,
        assistance:exposed?4:state.mastery[q.id].lastAssistance,first,ts:row.created_at});
    }
  }
  return {state,recent:recent.slice(-50).reverse(),last:rows.results.at(-1)?.created_at||null};
}
function summarize(a,h) {
  const values=Object.values(h.state.mastery), first=Object.values(h.state.firstAttempts);
  const attempts=values.reduce((n,v)=>n+v.attempts,0),correct=values.reduce((n,v)=>n+v.correct,0);
  return {id:a.id,name:a.name,attempts,correct,accuracy:attempts?correct/attempts:null,
    passed:units.filter(u=>Curriculum.core(u).every(q=>h.state.mastery[q.id]?.correct>0)).length,total:units.length,
    first: first.length, independent:first.filter(v=>v.correct&&v.assistance===0).length,
    wrongbook:Object.values(h.state.wrongbook).filter(v=>v.active).length,
    exposures:Object.values(h.state.exposures).reduce((n,v)=>n+v,0),last:h.last, recent:h.recent};
}
async function append(env,a,b,kind) {
  if(typeof b.event_id!=="string"||!/^[A-Za-z0-9-]{16,64}$/.test(b.event_id))fail(400,"无效事件编号");
  const q=questions.get(b.question);
  if(!q||q.version!==b.version)fail(400,"题目不存在或版本不匹配");
  let payload;
  if(kind==="wrongbook") {
    if(!["add","remove"].includes(b.action))fail(400,"无效错题操作");
    payload={action:b.action};
  } else if(kind==="exposure")payload={answer:null,assistance:4};
  else {
    if(!Number.isInteger(b.assistance)||b.assistance<0||b.assistance>3||!QuizState.valid(q,b.answer)||
      (q.type==="f"&&typeof b.answer!=="string")||(q.type==="n"&& !["string","number"].includes(typeof b.answer))||(typeof b.answer==="string"&&b.answer.length>500))fail(400,"无效作答");
    payload={answer:b.answer,assistance:b.assistance};
  }
  // 重复事件只接受一次，且学号以服务器会话为准，不接受客户端指定。
  await env.DB.prepare(`INSERT INTO learning_events(student_key,event_id,question_id,version,kind,payload,created_at)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(student_key,event_id) DO NOTHING`).bind(key(a),b.event_id,q.id,q.version,kind,JSON.stringify(payload),Date.now()).run();
  return json({ok:true});
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url), path=url.pathname;
    if(!path.startsWith("/api/"))return env.ASSETS.fetch(request);
    try {
      const list=roster(env), method=request.method;
      // 不通过 CORS 暴露接口，学生及教师统一在同一 Worker 域名使用。
      const s=await session(request,env,list);
      if(method==="GET"&&path==="/api/session")return json({account:s?account(s.actor,s.csrf):null});
      if(method==="POST") {
        const b=await body(request,url);
        if(path==="/api/login")return await login(request,env,list,b,s);
        const a=guard(s);
        if(request.headers.get("X-Course-Csrf")!==s.csrf)fail(403,"会话校验失败，请重新登录");
        if(path==="/api/logout") {
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(s.digest).run();
          return json({ok:true},200,{"Set-Cookie":cookie("",0)});
        }
        if(path==="/api/attempt"||path==="/api/wrongbook"||path==="/api/exposure") {
          guard(s,"student");
          return await append(env,a,b,path.split("/").at(-1));
        }
      }
      if(method==="GET"&&path==="/api/state")return json((await history(env,guard(s,"student"))).state);
      if(method==="GET"&&path==="/api/teacher/students") {
        guard(s,"teacher");
        const students=[];
        for(const a of list.filter(x=>x.role==="student"))students.push(summarize(a,await history(env,a)));
        return json({students,demo:true});
      }
      if(method==="GET"&&path==="/api/question-stats") {
        guard(s,"student");
        return json({available:false,reason:"测试阶段不公开同学个人作答；班级统计暂未开放。"});
      }
      if(path.startsWith("/api/exam"))fail(403,"测试账号不提供正式考核");
      return json({error:"接口不存在"},404);
    } catch(e) {
      // 不向浏览器暴露数据库结构、账号名单或内部异常。
      return json({error:e.status?e.message:"服务暂不可用"},e.status||500);
    }
  }
};
