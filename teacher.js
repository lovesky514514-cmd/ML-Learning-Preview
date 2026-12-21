(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
  let actor=null,students=[],chosen=null,busy=false,requestGeneration=0;
  const percent=n=>n==null?"—":Math.round(n*100)+"%";
  const time=n=>n==null?"尚未练习":new Date(n).toLocaleString("zh-CN",{hour12:false,timeZone:"Asia/Shanghai"});
  // 仅使用服务器会话授权，教师页面本身不包含账号及学生数据。
  async function api(path,data) {
    const options={credentials:"same-origin",cache:"no-store"};
    if(data!==undefined)Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json","X-Course-Request":"1","X-Course-Csrf":actor?.csrf||""},body:JSON.stringify(data)});
    const response=await fetch(path,options), result=await response.json().catch(()=>({error:"课堂服务暂不可用"}));
    if(!response.ok)throw Object.assign(new Error(result.error||"请求失败"),{status:response.status});
    return result;
  }
  function locked(message) {
    requestGeneration++;
    actor=null;students=[];chosen=null;$("dashboard").hidden=true;$("logout").hidden=true;
    $("identity").textContent="";$("students").replaceChildren();$("metrics").replaceChildren();$("detail").replaceChildren();
    const link=el("a","返回课堂登录","link");link.href="/";
    $("status").replaceChildren(el("h1",message),link);$("status").hidden=false;
  }
  function metric(n,label) {const d=el("div",null,"metric");d.append(el("strong",n),el("span",label));return d;}
  function cell(n,label) {const d=el("div");d.append(el("strong",n),el("small",label));return d;}
  function detail(student) {
    chosen=student.id;
    const d=$("detail");d.hidden=false;
    d.replaceChildren(el("h2",student.name+" · 学习详情"),el("p",student.id+" / 最近活动："+time(student.last)));
    const grid=el("div",null,"detail-grid");
    grid.append(metric(student.attempts,"累计提交"),metric(percent(student.accuracy),"练习正确率"),metric(student.independent+"/"+student.first,"首次独立答对 / 首次作答"),metric(student.wrongbook,"当前错题"),metric(student.exposures,"查看答案次数"));
    d.append(grid,el("h2","最近练习"));
    if(!student.recent.length)d.append(el("p","暂无学习记录。"));
    // 用户姓名、题目及统计均使用 textContent，避免输入内容生成 HTML。
    for(const event of student.recent){
      const row=el("div",null,"event"),text=el("div");
      text.append(el("p",event.question),el("small",time(event.ts)+(event.first?" · 首次提交":"")+(event.assistance&&event.kind!=="exposure"?" · 使用提示或已查看答案":"")));
      const label=event.kind==="exposure"?"查看答案":event.correct?"正确":"错误";
      row.append(text,el("span",label,"tag "+(event.kind==="exposure"?"exposure":event.correct?"":"wrong")));d.append(row);
    }
  }
  function list() {
    const query=$("search").value.trim(), target=$("students");
    target.replaceChildren();
    for(const student of students.filter(s=>s.id.includes(query)||s.name.includes(query))) {
      const row=el("div",null,"student-row");
      const identity=cell(student.name,student.id),progress=cell(student.passed+"/"+student.total,"关卡完成");
      const bar=el("div",null,"progress"), fill=el("span");fill.style.width=percent(student.total?student.passed/student.total:0);bar.append(fill);progress.append(bar);
      const b=el("button","查看详情");b.addEventListener("click",()=>{detail(student);$("detail").scrollIntoView({block:"nearest"});});
      row.append(identity,progress,cell(student.attempts,"提交次数"),cell(percent(student.accuracy),"正确率"),cell(student.wrongbook,"错题"),cell(time(student.last),"最近活动"),b);target.append(row);
    }
    if(!target.children.length)target.append(el("p","没有符合条件的学生。"));
  }
  async function refresh() {
    if(busy||!actor)return;
    busy=true;const generation=++requestGeneration;$("refresh").disabled=true;$("message").textContent="";
    try {
      const response=await api("/api/teacher/students");
      if(generation!==requestGeneration||!actor)return;
      students=response.students;
      const attempts=students.reduce((n,s)=>n+s.attempts,0),correct=students.reduce((n,s)=>n+s.correct,0);
      $("metrics").replaceChildren(metric(students.length,"学生人数"),metric(students.filter(s=>s.last).length,"已学习人数"),metric(attempts,"累计练习提交"),metric(percent(attempts?correct/attempts:null),"整体练习正确率"));
      list();
      const selected=students.find(s=>s.id===chosen);
      if(selected)detail(selected);else $("detail").hidden=true;
    } catch(e) {
      if(e.status===401||e.status===403)locked("请使用教师账号登录");else $("message").textContent=e.message;
    } finally {busy=false;$("refresh").disabled=false;}
  }
  $("refresh").onclick=refresh;$("search").oninput=list;
  $("logout").onclick=async()=>{
    try{await api("/api/logout",{});locked("已退出教师账号");location.replace("/");}
    catch(e){$("message").textContent=e.message;}
  };
  api("/api/session").then(async result=>{
    if(result.account?.role!=="teacher")return locked("请使用教师账号登录");
    actor=result.account;$("identity").textContent=actor.name+" · "+actor.id;
    $("logout").hidden=false;$("status").hidden=true;$("dashboard").hidden=false;
    await refresh();
  }).catch(e=>locked(e.message));
})();
