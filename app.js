(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const screen=$("screen"),nav=$("nav"),catalog=window.COURSE_CATALOG;
  const el=(tag,cls="",txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
  const button=(txt,fn,cls="secondary")=>{const b=el("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b;};
  const units=catalog.courses.flatMap(c=>c.chapters.flatMap(ch=>ch.units));
  const questions=units.flatMap(u=>u.questions),byId=new Map(questions.map(q=>[q.id,q]));
  const byUnit=new Map(units.map(u=>[u.id,u]));
  const preview=document.documentElement.dataset.mode==="preview";
  const apiEnabled=!preview&&location.protocol!=="file:";
  let account=null,state=LearningState.get("ml-v2-preview:guest"),key="ml-v2-preview:guest",syncing=false,active="ml",toastTimer;
  let labCleanup=null;
  const navItems=[["learn","学习路径","M3 5h6v6H3z M13 13h8v8h-8z M6 11v6h7 M16 5h5v5h-5z"],["practice","错题复习","M20 7a8 8 0 1 0 1 9 M20 3v5h-5 M12 8v4l3 2"],["lab","算法实验","M9 3h6 M10 3v7l-6 9h16l-6-9V3 M7 15h10"],["profile","学习档案","M4 20V4h16v16z M8 9h8 M8 13h8 M8 17h5"],["teacher","教师管理","M3 5h18v13H3z M8 22h8 M12 18v4 M8 9h8 M8 13h5"]];
  function icon(path){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");const p=document.createElementNS(svg.namespaceURI,"path");p.setAttribute("d",path);p.setAttribute("stroke-linecap","round");p.setAttribute("stroke-linejoin","round");svg.append(p);return svg;}
  function toast(msg){clearTimeout(toastTimer);$("toast").textContent=msg;$("toast").classList.add("show");toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3500);}
  function save(){state.activeCourse=active;if(!LearningState.put(key,state))toast("浏览器存储不可用，刷新可能丢失本地记录");refreshStatus();}
  function refreshStatus(){
    $("mode").textContent=account?account.role==="teacher"?"教师账号":account.id+" · 学生":"访客学习";
    $("account").textContent=preview?"公开体验":account?"退出 "+account.id:"登录";
    $("sync").textContent=state.pending.length?state.pending.length+" 条待同步":account?"记录已同步或本地可用":"学习记录：本地";
  }
  async function request(path,data){
    const options={credentials:"same-origin",headers:{}};
    if(data!==undefined){options.method="POST";options.headers={"Content-Type":"application/json","X-Course-Request":"1","X-Course-Csrf":account?.csrf||""};options.body=JSON.stringify(data);}
    const rsp=await fetch(path,options),result=await rsp.json();if(!rsp.ok)throw Error(result.error||"请求失败");return result;
  }
  function selectAccount(acc){
    account=acc;key=acc?"ml-v2:account:"+acc.id:"ml-v2:guest";state=LearningState.get(key);active=catalog.courses.some(c=>c.id===state.activeCourse)?state.activeCourse:"ml";
    $("course").value=active;updateCourseUI();refreshStatus();
  }
  async function sync(){
    if(!account||account.role!=="student"||syncing||!apiEnabled)return;
    syncing=true;const owner=account.id,ownerKey=key;let completedSync=false;
    try{
      while(state.pending.length&&account?.id===owner){
        const event=state.pending[0];await request("/api/attempt",event);
        if(account?.id!==owner||key!==ownerKey)return;
        state.pending.shift();save();
      }
      if(account?.id!==owner)return;
      const res=await request("/api/state");
      if(account?.id!==owner||key!==ownerKey)return;
      // 未提交事件仍保留；服务端结果合并后重新应用这一部分本地预测状态。
      const merged={...res.mastery};
      for(const ev of state.pending){const q=byId.get(ev.question);if(q)merged[q.id]=LearningState.score(merged[q.id],Science.mark(q,ev.answer));}
      state.mastery=merged;save();completedSync=true;
    }catch(err){toast("同步未完成，记录保留在本机："+err.message);}
    finally{syncing=false;if(completedSync&&account?.id===owner&&state.pending.length)setTimeout(sync,0);}
  }
  function record(q,value,ok){
    state.mastery[q.id]=LearningState.score(state.mastery[q.id],ok);
    if(account?.role==="student"){
      const id=crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
      state.pending.push({event_id:id,question:q.id,version:q.version,answer:value});
    }
    save();void sync();
  }
  const resolved=q=>!!state.mastery[q.id]?.correct;
  const completion=u=>u.questions.every(resolved);
  const course=()=>catalog.courses.find(c=>c.id===active);
  function goto(page){if(location.hash==="#"+page){render();window.scrollTo(0,0);}else location.hash=page;}
  function head(name,desc){const d=el("div","page-header"),box=el("div");box.append(el("h1","",name));if(desc)box.append(el("p","muted",desc));d.append(box);screen.append(d);return d;}
  function card(title){const c=el("section","card");if(title)c.append(el("h2","",title));return c;}
  function bar(x){const d=el("div","progress-bar"),s=el("span");s.style.width=Math.min(100,Math.max(0,x))+"%";d.append(s);return d;}
  function stat(n,title){const d=el("div","stat");d.append(el("strong","",n),el("span","",title));return d;}
  function summary(c){
    const qs=c.chapters.flatMap(ch=>ch.units.flatMap(u=>u.questions));
    const done=qs.filter(resolved).length;
    const due=qs.filter(q=>state.mastery[q.id]&&state.mastery[q.id].due<=Date.now()).length;
    return {qs,done,due,pct:qs.length?Math.round(done/qs.length*100):0};
  }
  const glyphs={
    book:"M4 4h6a2 2 0 0 1 2 2v15a3 3 0 0 0-3-3H4z M20 4h-6a2 2 0 0 0-2 2v15a3 3 0 0 1 3-3h5z",
    layers:"M12 3 3 8l9 5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
    graph:"M3 20V4 M3 20h18 M6 16l5-4 4 2 6-8 M16 6h5v5",
    target:"M12 2a10 10 0 1 0 10 10 M12 7a5 5 0 1 0 5 5 M12 12l9-9 M16 3h5v5",
    distance:"M4 19V5h14 M4 19l14-14 M4 15h4v4 M17 5h3 M18.5 3.5v3",
    nodes:"M4 5h5v5H4z M16 14h5v5h-5z M7 10v7h9 M10 7h6v7",
    code:"M8 6 2 12l6 6 M16 6l6 6-6 6 M14 4l-4 16",
    test:"M9 3h6 M10 3v8l-6 9h16l-6-9V3 M8 16h8",
    check:"M5 12l5 5L20 7",
    forward:"M8 5l8 7-8 7",
    lock:"M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3",
    spark:"M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z",
    clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2"
  };
  function courseMark(id){return icon(id==="python"?glyphs.code:id==="math"?glyphs.distance:glyphs.graph);}
  function updateCourseUI(){
    const c=course(),trigger=$("courseTrigger");
    if(!trigger||!c)return;
    trigger.replaceChildren();
    const mark=el("span","course-mark");mark.append(courseMark(c.id));
    const label=el("span","course-trigger-label");label.append(el("span","course-trigger-name",c.title),el("span","course-trigger-sub","切换课程"));
    trigger.append(mark,label,icon("M6 9l6 6 6-6"));
    $("courseMenu").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.course===active)));
  }
  function chapterTrail(ch,next){
    const section=el("section","trail-section "+(ch.id==="02"?"chapter-two":"chapter-one"));
    section.id="chapter-"+ch.id;
    const count=ch.units.filter(completion).length,header=el("div","trail-banner"),title=el("div");
    title.append(el("div","trail-chapter","第 "+Number(ch.id)+" 章"),el("h2","",ch.title));
    header.append(title);
    const chapterProgress=el("div","chapter-progress");chapterProgress.append(el("strong","",count+"/"+ch.units.length),el("span","","关卡完成"));header.append(chapterProgress);
    section.append(header);
    const map=el("div","trail-map");
    const offset=[39,55,66,54,38,29,44,61],icons=["book","layers","graph","target","distance","nodes","code","test"];
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 1000 "+ch.units.length*110);svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("aria-hidden","true");svg.classList.add("trail-line");
    for(let i=1;i<ch.units.length;i++){
      const path=document.createElementNS(svg.namespaceURI,"path"),x1=offset[(i-1)%8]*10,x2=offset[i%8]*10,y1=(i-1)*110+55,y2=i*110+55;
      path.setAttribute("d", "M"+x1+" "+y1+" C"+x1+" "+(y1+55)+" "+x2+" "+(y2-55)+" "+x2+" "+y2);
      if(completion(ch.units[i-1]))path.classList.add("done");
      svg.append(path);
    }
    map.append(svg);
    ch.units.forEach((u,i)=>{
      const solved=u.questions.filter(resolved).length,done=completion(u),current=u===next,pos=offset[i%8];
      const row=el("div","trail-row");
      row.style.setProperty("--station-x",pos+"%");
      const node=button("",()=>start(u),"trail-node "+(done?"completed":current?"current":"upcoming")+(pos>=50?" label-left":" label-right"));
      node.setAttribute("aria-label",u.title+" · "+(done?"已完成，重新练习":current?"继续学习":"预习")+" · "+solved+"/"+u.questions.length);
      const face=el("span","node-face");face.append(icon(done?glyphs.check:glyphs[icons[i%8]]));
      const ring=el("span","node-ring");ring.style.setProperty("--mastery",solved/u.questions.length*100+"%");
      const label=el("span","node-label");label.append(el("span","node-title",u.title),el("span","node-status",done?"已完成":current?"开始学习  ·  "+solved+"/"+u.questions.length:"第 "+(i+1)+" 关 · "+u.questions.length+" 题"));
      node.append(ring,face,label);row.append(node);map.append(row);
    });
    section.append(map);
    return section;
  }
  function learn(){
    const c=course();
    if(!c.enabled){
      head(c.title);
      const empty=el("section","course-empty"),mark=el("div","empty-mark");mark.append(courseMark(c.id));empty.append(mark,el("h2","","课程尚未开放"),el("p","muted","发布课程后即可开始学习。"),button("返回机器学习",()=>{active="ml";$("course").value=active;save();updateCourseUI();render();},"primary"));screen.append(empty);return;
    }
    const localUnits=c.chapters.flatMap(ch=>ch.units),next=localUnits.find(u=>!completion(u)),sum=summary(c),completed=localUnits.filter(completion).length;
    const grid=el("div","learning-layout"),feed=el("div","learning-feed"),rail=el("aside","learning-rail");
    const feedHeader=el("div","feed-heading");feedHeader.append(el("h1","","学习路径"),el("span","feed-count",completed+" / "+localUnits.length+" 关"));feed.append(feedHeader);
    for(const ch of c.chapters.filter(ch=>ch.enabled))feed.append(chapterTrail(ch,next));
    const upcoming=el("details","upcoming-courses"),upcomingHead=el("summary","","后续课程章节");upcoming.append(upcomingHead);
    c.chapters.filter(ch=>!ch.enabled).forEach(ch=>{const row=el("div","locked-row");row.append(icon(glyphs.lock),el("b","",(Number(ch.id))+" · "+ch.title),el("span","small","待开放"));upcoming.append(row);});feed.append(upcoming);
    const nextBox=el("section","next-lesson"),nextIcon=el("span","next-lesson-icon");nextIcon.append(icon(glyphs.spark));
    nextBox.append(nextIcon,el("div","next-label",next?"下一关":"复习时间"),el("h2","",next?.title||"巩固已学知识"),button(next?"开始学习":"开始复习",()=>next?start(next):goto("practice"),"primary wide"));rail.append(nextBox);
    const progress=card("学习进度"),count=el("div","progress-count");count.append(el("strong","",sum.pct+"%"),el("span","muted",completed+"/"+localUnits.length+" 关已完成"));progress.append(count,bar(sum.pct));
    const statRow=el("div","rail-stat");statRow.append(stat(sum.done,"已答对"),stat(sum.due,"待复习"));progress.append(statRow,button("查看学习档案",()=>goto("profile"),"wide secondary"));rail.append(progress);
    const review=card("错题与复习");review.append(el("p","muted",sum.due?sum.due+" 道题等待复习":"错题和到期题目将在这里汇集。"),button("进入复习",()=>goto("practice"),"wide secondary"));rail.append(review);
    const experiment=el("section","rail-experiment"),expIcon=el("span","exp-icon");expIcon.append(icon(glyphs.test));const expText=el("div");expText.append(el("strong","","算法实验"),el("p","muted small","动手调整参数，观察模型变化"));experiment.append(expIcon,expText,button("",()=>goto("lab"),"icon-arrow"));experiment.lastChild.append(icon(glyphs.forward));experiment.lastChild.setAttribute("aria-label","打开算法实验");rail.append(experiment);
    grid.append(feed,rail);screen.append(grid);
  }
  function start(unit,subset){
    cleanup();document.body.classList.add("lesson-mode");screen.replaceChildren();window.scrollTo(0,0);$("breadcrumb").textContent=unit.title;
    Quiz.mount(screen,unit,subset||unit.questions,{el,button,record,finish:(done,correct,total)=>{
      if(!done){render();return;}
      screen.replaceChildren();const c=el("section","lesson-result"),mark=el("div","result-mark");mark.append(icon(glyphs.check));c.append(mark,el("h2","","关卡完成"),el("p","muted",unit.title),el("h1","",correct+" / "+total+" 道答对"),bar(correct/total*100),el("p","muted",correct===total?"全部答对！":"错题已记录，可继续复习。"),button("返回学习路径",()=>goto("learn"),"primary wide"),button("查看错题",()=>goto("practice"),"secondary wide"));screen.append(c);
    }});
  }
  function practice(){
    head("错题与复习","根据当前掌握记录安排复习，不限制学习次数。");const c=card("待复习"),due=summary(course()).qs.filter(q=>state.mastery[q.id]&&state.mastery[q.id].due<=Date.now()).sort((a,b)=>state.mastery[a.id].due-state.mastery[b.id].due);
    c.append(el("h1","",due.length+" 道"),button("开始复习",()=>start({title:"本轮复习",lesson:"重新回忆知识点，检查是否理解。"},due.slice(0,8)),"primary"));
    c.lastChild.disabled=!due.length;
    if(!due.length)c.append(el("p","muted","目前没有到期题目。你可以回到学习路径复习任意关卡。"));
    due.slice(0,15).forEach(q=>{const r=el("div","locked-row");r.append(el("span","pill gold",state.mastery[q.id].lastCorrect?"到期":"错题"),el("span","",q.prompt));c.append(r);});screen.append(c);
  }
  function profile(){
    head("学习档案","记录的是练习表现，不作为正式课程成绩。");const c=course(),sum=summary(c),m=sum.qs.map(q=>state.mastery[q.id]).filter(Boolean),attempts=m.reduce((s,v)=>s+v.attempts,0),correct=m.reduce((s,v)=>s+v.correct,0),box=card(c.title),stats=el("div","stat-grid");
    stats.append(stat(sum.done+"/"+sum.qs.length,"已答对"),stat(attempts,"累计提交"),stat(attempts?Math.round(correct/attempts*100)+"%":"—","练习正确率"),stat(sum.due,"待复习"));box.append(stats);screen.append(box);
    const detail=card("章节进度");c.chapters.filter(ch=>ch.enabled).forEach(ch=>{const qs=ch.units.flatMap(u=>u.questions),n=qs.filter(resolved).length;detail.append(el("h3","",ch.title),el("p","muted small",n+"/"+qs.length+" 已答对"),bar(qs.length?100*n/qs.length:0));});detail.style.marginTop="16px";screen.append(detail);
    detail.append(button("导出个人学习记录",()=>{const blob=new Blob([JSON.stringify({course:c.id,mastery:Object.fromEntries(sum.qs.filter(q=>state.mastery[q.id]).map(q=>[q.id,state.mastery[q.id]]))},null,2)],{type:"application/json"});const a=el("a");a.href=URL.createObjectURL(blob);a.download="学习记录.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);},"secondary"));
  }
  async function teacher(){
    head("教师管理","管理学生学习码与课程练习记录。");
    if(preview){const c=card("教师功能需启动本机服务");c.append(el("p","muted","公开体验版仅保存本浏览器中的练习记录，不联网收集学生数据。正式版本支持学生账号、学习码、作答统计和 CSV 导出。"),button("返回学习路径",()=>goto("learn"),"primary"));screen.append(c);return;}
    if(account?.role!=="teacher"){const c=card("教师登录后可查看");c.append(button("登录教师账号",()=>openLogin(),"primary"));screen.append(c);return;}
    const t=card("学生账号"),form=el("form"),label=el("label","","每行一个学号（最多 40 个）"),input=el("textarea");input.rows=3;input.required=true;label.append(input);const submit=el("button","primary","创建学生");submit.type="submit";form.append(label,submit);const codes=el("pre","small");codes.style.whiteSpace="pre-wrap";t.append(form,codes);screen.append(t);
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const r=await request("/api/students",{ids:input.value});codes.textContent=r.created.map(x=>x.id+"　"+x.code).join("\n")+(r.duplicates.length?"\n已有账号："+r.duplicates.join("、"):"");input.value="";await load();}catch(err){toast(err.message);}finally{submit.disabled=false;}};
    const records=card("活动与难点"),holder=el("div");records.style.marginTop="16px";records.append(holder);screen.append(records);
    async function load(){
      try{const d=await request("/api/dashboard");holder.replaceChildren();const stats=el("div","stat-grid");stats.append(stat(d.students.length,"学生账号"),stat(d.students.reduce((s,x)=>s+x.attempts,0),"作答提交"));holder.append(stats);
        const a=el("a","secondary","导出学习记录 CSV");a.href="/api/export";a.style.display="inline-block";a.style.margin="12px 0";holder.append(a);
        const table=el("table"),h=el("tr");["学号","账号","作答数","答对题","管理"].forEach(s=>h.append(el("th","",s)));table.append(h);
        d.students.forEach(student=>{const r=el("tr");[student.id,student.active?"启用":"停用",student.attempts,student.solved].forEach(s=>r.append(el("td","",s)));const ops=el("td");
          [["停用","disable"],["启用","enable"],["重置学习码","reset"]].forEach(([label,action])=>{if((action==="disable"&&!student.active)||(action==="enable"&&student.active))return;ops.append(button(label,async()=>{if(action==="reset"&&!confirm("重置将关闭原有会话，继续？"))return;try{const res=await request("/api/student-status",{id:student.id,action});if(res.code)codes.textContent=res.id+"　"+res.code;await load();}catch(e){toast(e.message);}}));});r.append(ops);table.append(r);});const wrapper=el("div","table-wrap");wrapper.append(table);holder.append(wrapper,el("h3","","题目作答情况"));
        const rows=d.questions.sort((a,b)=>a.correct/a.attempts-b.correct/b.attempts).slice(0,10);rows.forEach(q=>{const item=el("div","locked-row");item.append(el("span","",q.prompt),el("span","pill",Math.round(q.correct/q.attempts*100)+"%"));holder.append(item);});
        if(!rows.length)holder.append(el("p","muted","学生提交作答后将显示题目正确率。"));
      }catch(e){holder.textContent=e.message;}
    }
    load();
  }
  function cleanup(){if(labCleanup){labCleanup();labCleanup=null;}}
  function render(){
    cleanup();document.body.classList.remove("lesson-mode");screen.replaceChildren();$("sidebar").classList.remove("open");updateCourseUI();$("menu").setAttribute("aria-expanded","false");
    const page=location.hash.slice(1)||"learn";const item=navItems.find(i=>i[0]===page);
    nav.querySelectorAll("a").forEach(a=>a.classList.toggle("active",a.hash==="#"+page));
    $("breadcrumb").textContent=item?.[1]||"学习路径";
    if(page==="practice")practice();else if(page==="profile")profile();else if(page==="teacher")teacher();else if(page==="lab"){head("算法实验","课堂演示数据与独立专业实验分别提供。");labCleanup=Lab.mount(screen,{el,button,card});}else learn();
  }
  function openLogin(){if(!apiEnabled){toast("离线预览模式：请启动本机服务进行账号登录");return;}$("authError").textContent="";$("authDialog").showModal();}
  $("cancelLogin").onclick=()=>$("authDialog").close();
  $("loginForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const r=await request("/api/login",{id:f.get("id"),code:f.get("code")});selectAccount(r.account);$("authDialog").close();e.target.reset();await sync();render();}catch(e){$("authError").textContent=e.message;}};
  $("account").onclick=preview?null:async()=>{if(!account)return openLogin();try{await request("/api/logout",{});selectAccount(null);render();}catch(e){toast(e.message);}};
  $("sync").onclick=preview?null:()=>sync();$("menu").onclick=()=>{const open=$("sidebar").classList.toggle("open");$("menu").setAttribute("aria-expanded",String(open));};
  catalog.courses.forEach(c=>{
    const option=el("option","",c.title);option.value=c.id;$("course").append(option);
    const item=button("",()=>{active=c.id;$("course").value=active;save();updateCourseUI();closeCourses();goto("learn");},"course-choice");
    item.dataset.course=c.id;item.setAttribute("aria-pressed","false");
    const mark=el("span","course-mark "+c.id);mark.append(courseMark(c.id));const label=el("span","course-choice-label");
    label.append(el("strong","",c.title),el("small","",c.enabled?"已开放 · 2 个章节":"待开放"));item.append(mark,label);$("courseMenu").append(item);
  });
  function closeCourses(){$("courseMenu").hidden=true;$("courseTrigger").setAttribute("aria-expanded","false");}
  $("courseTrigger").onclick=()=>{const opened=$("courseMenu").hidden;$("courseMenu").hidden=!opened;$("courseTrigger").setAttribute("aria-expanded",String(opened));};
  document.addEventListener("click",e=>{if(!e.target.closest(".course-switcher"))closeCourses();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeCourses();}});
  active=catalog.courses.some(c=>c.id===state.activeCourse)?state.activeCourse:"ml";$("course").value=active;updateCourseUI();$("course").onchange=()=>{active=$("course").value;save();updateCourseUI();goto("learn");};
  navItems.forEach(([id,label,path])=>{const a=el("a","nav-link");a.href="#"+id;a.append(icon(path),el("span","",label));nav.append(a);});
  window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0);});window.addEventListener("online",sync);
  // 访客不上传记录；登录后仅同步当前账号自己的队列。
  refreshStatus();render();
  if(apiEnabled)request("/api/session").then(async res=>{if(res.account){selectAccount(res.account);await sync();render();}}).catch(()=>toast("本地离线模式"));
})();
