(function(){
  "use strict";
  function mount(container,unit,questions,api){
    let index=0,selection,checked=false,passed=0,help=0,assisted=0,revealed=false;
    const {el,button}=api;
    function reset(){const q=questions[index];selection=q.type==="m"||q.type==="o"?[]:q.type==="p"?Array(q.items.length).fill(""):null;checked=false;help=0;revealed=false;}
    function valid(q){
      if(q.type==="p")return selection.every(Boolean);
      if(q.type==="o")return selection.length===q.options.length;
      if(q.type==="m")return selection.length>0;
      if(q.type==="f"||q.type==="n")return selection!==null&&String(selection).trim()!==""&&(q.type!=="n"||Number.isFinite(Number(selection)));
      return selection!==null;
    }
    function answerText(q){
      if(q.type==="s")return q.options[q.answer];
      if(q.type==="n")return String(q.answer);
      if(q.type==="f")return q.answer.join(" / ");
      if(q.type==="p")return q.items.map((x,i)=>x+" → "+q.answer[i]).join("；");
      return q.answer.map(i=>q.options[i]).join(q.type==="o"?" → ":"；");
    }
    function figure(kind){
      const canvas=el("canvas","plot"),compact=innerWidth<=680,W=compact?360:720,H=compact?270:310,L=compact?42:56,R=25,T=25,B=45;canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext("2d");
      const axis=(maxX,maxY,unitX,unitY)=>{
        const x=v=>L+v/maxX*(W-L-R),y=v=>H-B-v/maxY*(H-T-B);
        ctx.fillStyle="#fbfdfd";ctx.fillRect(0,0,W,H);
        ctx.font="14px system-ui";ctx.fillStyle="#4f6477";
        for(let i=0;i<=4;i++){
          const val=maxY*i/4;line(L,y(val),W-R,y(val),"#dee8ec",1);ctx.fillStyle="#4f6477";ctx.fillText(Number(val.toFixed(1)),9,y(val)+4);
        }
        line(L,T,L,H-B,"#677b89",1.6);line(L,H-B,W-R,H-B,"#677b89",1.6);
        ctx.fillText(unitY,L,18);ctx.fillText(unitX,W-R-90,H-12);return [x,y];
      };
      function line(x1,y1,x2,y2,color,width=3){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
      function dot(x,y,color,r=6){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
      function text(label,x,y,color="#4f6477"){ctx.fillStyle=color;ctx.fillText(label,x,y);}
      if(kind==="distance"){
        const [x,y]=axis(6,8,"坐标 x","坐标 y");
        dot(x(1),y(2),"#3169aa");dot(x(4),y(6),"#176c70");line(x(1),y(2),x(4),y(2),"#97acb8");line(x(4),y(2),x(4),y(6),"#97acb8");line(x(1),y(2),x(4),y(6),"#c78323");
        text("P(1,2)",x(1)-8,y(2)+22);text("Q(4,6)",x(4)+8,y(6)-8);
      }else if(kind==="slopes"){
        const [x,y]=axis(5,12,"输入 x","预测 y");
        line(x(0),y(2),x(5),y(11),"#176c70");line(x(0),y(2),x(5),y(5.5),"#c78323");dot(x(0),y(2),"#3169aa");
        text("A",x(5)-20,y(11)-9,"#176c70");text("B",x(5)-20,y(5.5)-9,"#9a661f");
      }else if(kind==="scatter"){
        const [x,y]=axis(6,12,"面积（示意）","成交价（示意）");
        [[1,2],[2,4],[3,4.8],[4,7],[5,8.5]].forEach(p=>dot(x(p[0]),y(p[1]),"#3169aa"));
      }else{
        const data=[[-1,-1],[0,0],[1,1]], rates=[.1,2.5],traces=rates.map(rate=>{let w=-2,b=2,history=[Science.cost(data,w,b)];for(let i=0;i<4;i++){let r=Science.step(data,w,b,rate);w=r.w;b=r.b;history.push(r.cost);}return history;});
        const [x,y]=axis(4,Math.ceil(Math.max(...traces.flat())),"迭代次数","代价 J");
        traces.forEach((a,k)=>{const color=k?"#c78323":"#176c70";a.forEach((v,i)=>{if(i)line(x(i-1),y(a[i-1]),x(i),y(v),color);dot(x(i),y(v),color);});});
        for(let i=0;i<=4;i++)text(String(i),x(i)-3,H-B+19);
        text("学习率 0.1",L+10,T+19,"#176c70");text("学习率 2.5",L+120,T+19,"#9a661f");
      }
      canvas.setAttribute("aria-label",kind==="slopes"?"两条直线截距均为2，A在B上方且更陡":kind==="distance"?"点P(1,2)与Q(4,6)及其横纵坐标差":kind==="scatter"?"五个房价观测点的散点图":"同一数据下两种步长的真实代价轨迹，0.1下降，2.5上升");
      const wrap=el("div");wrap.append(canvas);return wrap;
    }
    function render(){
      container.replaceChildren();
      const wrap=el("div","quiz-shell"),top=el("div","quiz-top");
      const exit=button("×",()=>{if(index===0&&!checked||confirm("已提交的记录会保留，退出当前关卡？"))api.finish(false);},"quiz-exit");exit.setAttribute("aria-label","退出关卡");top.append(exit);
      const progress=el("div","progress-bar"),fill=el("span");fill.style.width=((index+(checked?1:0))/questions.length*100)+"%";progress.append(fill);progress.setAttribute("role","progressbar");progress.setAttribute("aria-valuemin","0");progress.setAttribute("aria-valuemax",String(questions.length));progress.setAttribute("aria-valuenow",String(index+(checked?1:0)));
      top.append(progress,el("span","small muted",`${index+1}/${questions.length}`));wrap.append(top);
      const q=questions[index], card=el("section","quiz-body");
      
      const typeNames={s:"单选题",m:"多选题",n:"计算题",f:"填空题",o:"排序题",p:"配对题"};
      const ctx=api.context?.(q)||unit;const meta=el("div","quiz-meta");meta.append(el("span","quiz-location","第 "+Number(q.chapter)+" 章  /  "+ctx.title),el("span","pill",typeNames[q.type]));card.append(meta,el("h2","question",q.prompt));
      if(q.figure)card.append(figure(q.figure));
      const options=el("div","option-grid");let check;
      function update(){check.disabled=!valid(q)||checked;}
      if(q.type==="s"||q.type==="m"||q.type==="o"){
        if(q.type==="o")options.append(el("p","muted small","依次点击步骤完成排序；可重置重排。"));
        const list=el("div","option-grid");options.append(list);
        function refreshOptions(){
          list.replaceChildren();
          q.options.forEach((label,i)=>{
            const hit=q.type==="s"?selection===i:selection.includes(i);
            const item=button("",()=>{
              if(checked)return;
              if(q.type==="s")selection=i;
              if(q.type==="m")selection=hit?selection.filter(x=>x!==i):[...selection,i];
              if(q.type==="o"&&!hit)selection.push(i);
              refreshOptions();update();
            },"option"+(hit?" selected":""));
            item.setAttribute("aria-pressed",String(hit));item.disabled=checked||(q.type==="o"&&hit);
            item.append(el("span","option-k",q.type==="o"&&hit?String(selection.indexOf(i)+1):String.fromCharCode(65+i)),el("span","",label));list.append(item);
          });
          if(q.type==="o"&&!checked)list.append(button("重新排序",()=>{selection=[];refreshOptions();update();},"secondary"));
        }
        refreshOptions();
      }else if(q.type==="p"){
        q.items.forEach((label,i)=>{
          const row=el("label","pair-row");const select=el("select");const blank=el("option","","请选择");blank.value="";select.append(blank);
          q.options.forEach(v=>{const o=el("option","",v);o.value=v;select.append(o);});
          select.value=selection[i];select.disabled=checked;select.onchange=()=>{selection[i]=select.value;update();};
          row.append(el("span","",label),select);options.append(row);
        });
      }else{
        const input=el("input","text-input");input.type=q.type==="n"?"number":"text";if(q.type==="n")input.step="any";
        input.placeholder=q.type==="n"?"输入计算结果":"填写答案";input.setAttribute("aria-label","填写答案");input.value=selection??"";input.disabled=checked;
        input.oninput=()=>{selection=input.value;update();};options.append(input);
        input.addEventListener("keydown",e=>{if(e.key==="Enter"&&valid(q)&&!checked)check.click();});
      }
      card.append(options);
      if(!checked){
        const hints=el("section","hint-area"),head=el("div","hint-head");head.append(el("strong","","需要帮助？"),el("span","small muted",help+" / 3"));
        const items=QuestionHints(q,ctx);
        const list=el("div","hint-list");
        function updateHints(){list.replaceChildren();for(let i=0;i<help;i++){const h=el("div","hint-step");h.append(el("span","hint-number",String(i+1)),el("span","",items[i]));list.append(h);}reveal.hidden=help<3;next.hidden=help===3;head.lastChild.textContent=help+" / 3";}
        const next=button("提示 "+(help+1),()=>{if(help<3){help++;next.textContent="提示 "+(help+1);updateHints();}},"secondary hint-button");
        const reveal=button("查看答案",()=>{if(!confirm("查看答案将记为本题未独立答对，仍需自己完成后续练习。"))return;revealed=true;checked=true;assisted++;api.record(q,null,false,4);render();},"secondary hint-button");
        hints.append(head,list,next,reveal);updateHints();card.append(hints);
      }
      const footer=el("div","quiz-footer"),actions=el("div","quiz-actions");
      check=button("检查答案",()=>{
        if(checked||!valid(q))return;
        checked=true;const ok=Science.mark(q,selection);if(ok)passed++;if(help)assisted++;
        api.record(q,structuredClone(selection),ok,help);
        // 重绘选项并禁用，避免重复提交。
        render();
      },"primary");
      if(!checked){actions.append(check);footer.append(actions);update();}
      else{
        const ok=!revealed&&Science.mark(q,selection);
        footer.classList.add(ok?"success":"wrong");
        const feedback=el("div","feedback"+(ok?"":" wrong"));feedback.setAttribute("role","status");
        feedback.append(el("strong","",revealed?"参考答案："+answerText(q):ok?"回答正确！":"正确答案："+answerText(q)),el("p","",q.explanation));footer.append(feedback);
        const stats=el("details","class-stats"),summary=el("summary","","查看同学作答统计");stats.append(summary);stats.addEventListener("toggle",async()=>{if(!stats.open||stats.dataset.loaded)return;stats.dataset.loaded="1";try{const result=await api.classStats?.(q);if(!result||!result.available){stats.append(el("p","small muted",result?.reason||"公开体验暂未连接班级数据"));return;}stats.append(el("p","","独立作答 "+result.total+" 人 · 正确率 "+Math.round(result.rate*100)+"%"));for(const item of result.options||[]){const r=el("div","distribution");r.append(el("span","",item.label),el("meter"));r.lastChild.min=0;r.lastChild.max=1;r.lastChild.value=item.count/result.total;r.append(el("b","",Math.round(item.count/result.total*100)+"%"));stats.append(r);}}catch(e){stats.append(el("p","small muted","班级数据暂不可用"));}});card.append(stats);
        actions.append(button(index===questions.length-1?"完成关卡":"继续下一题",()=>{
          index++;
          if(index>=questions.length){api.finish(true,passed,questions.length,assisted);return;}
          reset();render();
        },"primary"));footer.append(actions);
      }
      wrap.append(card,footer);container.append(wrap);
    }
    reset();render();
  }
  window.Quiz={mount};
})();
