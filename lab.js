(function(){
  "use strict";
  function mount(container,api){
    const {el,button,card}=api;
    let points=[[1,2],[2,4],[3,4.8],[4,7],[5,8.5]];
    const validation=[[1.5,3.1],[3.5,6.2],[4.8,8.1]];
    let w=0,b=1,rate=.03,rotation=.55,history=[],view="scatter",timer=null,drag=-1;
    const original=points.map(p=>p.slice());
    const controls=card("模型参数"),panel=card("预测线与代价"),layout=el("div","lab-grid"),tabs=el("div","tab-row"),plot=el("canvas","plot");
    plot.width=840;plot.height=445;plot.setAttribute("aria-label","互动科学图：可拖动散点，或切换代价曲面与训练曲线");
    const c=plot.getContext("2d"),stats=el("div","lab-stats"),result=el("p","small muted"),table=el("div","table-wrap");
    const hint=el("p","small muted","蓝色圆点为教学观测。拖动散点改变数据，再观察误差和代价。");
    const tabsList=[["scatter","数据与预测"],["surface","三维代价曲面"],["trace","训练曲线"]];
    tabsList.forEach(([id,label])=>tabs.append(button(label,()=>{view=id;tabs.querySelectorAll("button").forEach((x,i)=>x.classList.toggle("active",tabsList[i][0]===id));angle.wrap.hidden=id!=="surface";hint.textContent=id==="surface"?"曲面展示固定样本下不同斜率、截距的代价；当前参数以橙点标记。":id==="trace"?"每次同步更新后记录代价；改变样本或手动调整参数将重置轨迹。":"蓝色圆点为教学观测。拖动散点改变数据，再观察误差和代价。";draw();},"tab"+(id===view?" active":""))));
    panel.append(tabs,plot,hint,stats,table);
    const fields={};
    function slider(name,min,max,step,value,callback){
      const wrap=el("div","slider-row"),label=el("label"),val=el("strong","",Number(value).toFixed(2)),input=el("input");
      input.type="range";input.min=min;input.max=max;input.step=step;input.value=value;input.setAttribute("aria-label",name);label.append(el("span","",name),val);input.oninput=()=>{val.textContent=Number(input.value).toFixed(2);callback(Number(input.value));};wrap.append(label,input);controls.append(wrap);return {wrap,val,input};
    }
    function resetTrace(){history=[Science.cost(points,w,b)];}
    fields.w=slider("斜率 w",-1,4,.01,w,v=>{w=v;resetTrace();draw();});
    fields.b=slider("截距 b",-3,10,.01,b,v=>{b=v;resetTrace();draw();});
    fields.rate=slider("学习率",-0,1,.01,rate,v=>{rate=v;draw();});
    const angle=slider("旋转视角",-.9,1.1,.02,rotation,v=>{rotation=v;draw();});angle.wrap.hidden=true;
    function updateWidgets(){for(const k of ["w","b"]){const v=k==="w"?w:b;fields[k].input.value=v;fields[k].val.textContent=v.toFixed(3);}fields.rate.input.value=rate;fields.rate.val.textContent=rate.toFixed(2);}
    function step(){
      if(history.length>=1001){stop();result.textContent="已完成 1000 次迭代，复位参数后可重新训练。";return;}
      const next=Science.step(points,w,b,rate);
      if(!Number.isFinite(next.cost)||next.cost>1e12){stop();result.textContent="参数变化过大，训练已暂停。请降低学习率或复位模型。";return;}
      w=next.w;b=next.b;history.push(next.cost);updateWidgets();draw();
    }
    function stop(){if(timer!==null){clearInterval(timer);timer=null;play.textContent="连续训练";}}
    const actions=el("div","actions"),play=button("连续训练",()=>{if(timer!==null){stop();return;}timer=setInterval(step,280);play.textContent="暂停训练";},"secondary");
    actions.append(button("训练一步",step,"primary"),play,button("复位参数",()=>{stop();w=0;b=1;rate=.03;resetTrace();updateWidgets();draw();},"secondary"),button("恢复教学数据",()=>{stop();points=original.map(p=>p.slice());resetTrace();draw();},"secondary"));
    controls.append(actions,result);
    const formula=el("div","stat");formula.append(el("h3","","半均方代价"),el("p","small","J = Σ(ŷ − y)² / (2m)"),el("p","small muted","w 与 b 在同一旧参数下计算梯度，再同步更新。"));controls.append(formula);
    layout.append(panel,controls);container.append(layout);
    const practice=card("专业练习 · 模拟数据");practice.style.marginTop="18px";
    [["材料方向","模拟混凝土配比与抗压强度数据","material-demo.csv"],["电子方向","模拟负载与逆变器温度数据","electronics-demo.csv"]].forEach(([title,desc,file])=>{const row=el("div","assignment"),box=el("div"),a=el("a","","下载模拟 CSV");box.append(el("strong","",title),el("p","muted small",desc));a.href="downloads/"+file;a.download=file;row.append(box,a);practice.append(row);});container.append(practice);
    function clear(){c.clearRect(0,0,plot.width,plot.height);c.fillStyle="#fbfdfd";c.fillRect(0,0,plot.width,plot.height);}
    const W=840,H=445,P=55;
    const px=x=>P+x/6*(W-P*2),py=y=>H-P-y/12*(H-2*P);
    function line(x1,y1,x2,y2,color,width=2){
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    function text(s,x,y,color="#536b7d",font=14){c.fillStyle=color;c.font=font+"px system-ui";c.fillText(s,x,y);}
    function dot(x,y,col,r=7){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();}
    function axes(){
      for(let x=0;x<=6;x++){line(px(x),P,px(x),H-P,"#e0e8eb",1);text(String(x),px(x)-4,H-P+20);}
      for(let y=0;y<=12;y+=2){line(P,py(y),W-P,py(y),"#e0e8eb",1);text(String(y),P-30,py(y)+5);}
      line(P,P,P,H-P,"#758995");line(P,H-P,W-P,H-P,"#758995");text("输入 x（示意单位）",W/2-65,H-11);text("目标 y",P,25);
    }
    function scatter(){
      axes();c.save();c.beginPath();c.rect(P,P,W-P*2,H-P*2);c.clip();
      line(px(0),py(Science.predict(0,w,b)),px(6),py(Science.predict(6,w,b)),"#c78323",4);
      points.forEach(([x,y],i)=>{c.setLineDash([5,4]);line(px(x),py(y),px(x),py(Science.predict(x,w,b)),"#d17c79",2);c.setLineDash([]);dot(px(x),py(y),i===drag?"#0e5357":"#3169aa",8);});
      c.restore();text("蓝：观测    橙：预测线    红：残差",P+5,43);
    }
    function surface(){
      const limW=[-1,4],limB=[-3,10],size=24;
      const scale=Math.max(...[[-1,-3],[-1,10],[4,-3],[4,10]].map(p=>Science.cost(points,...p)),1);
      const proj=(ww,bb,z)=>{const x=(ww-1.5)/2.5,y=(bb-3.5)/6.5;const a=x*Math.cos(rotation)-y*Math.sin(rotation),d=x*Math.sin(rotation)+y*Math.cos(rotation);return [W/2+a*245,H*.68+d*70-Math.min(z/scale,1.8)*220];};
      for(let i=0;i<=size;i++){
        const ww=limW[0]+(limW[1]-limW[0])*i/size;
        for(let j=0;j<size;j++){const y=limB[0]+(limB[1]-limB[0])*j/size,y2=limB[0]+(limB[1]-limB[0])*(j+1)/size;const a=proj(ww,y,Science.cost(points,ww,y)),b2=proj(ww,y2,Science.cost(points,ww,y2));line(...a,...b2,"#90bace",1);}
      }
      for(let i=0;i<=size;i++){
        const bb=limB[0]+(limB[1]-limB[0])*i/size;
        for(let j=0;j<size;j++){const x=limW[0]+(limW[1]-limW[0])*j/size,x2=limW[0]+(limW[1]-limW[0])*(j+1)/size;line(...proj(x,bb,Science.cost(points,x,bb)),...proj(x2,bb,Science.cost(points,x2,bb)),"#5898ac",1);}
      }
      const base=proj(-1,-3,0),ax=proj(4,-3,0),ay=proj(-1,10,0);
      line(...base,...ax,"#5e7181",2);line(...base,...ay,"#5e7181",2);text("w",ax[0],ax[1]+17);text("b",ay[0],ay[1]+17);
      if(w>=-1&&w<=4&&b>=-3&&b<=10){const here=proj(w,b,Science.cost(points,w,b));dot(...here,"#c78323",8);text("当前参数",here[0]+10,here[1]-8,"#8b5d22");}else text("当前参数已超出显示窗口",P,45,"#ac343a");
      text("代价 J(w,b) · 投影高度按显示范围缩放",P,25);
    }
    function trace(){
      const max=Math.max(1,...history),x=i=>P+i/Math.max(1,history.length-1)*(W-2*P),y=j=>H-P-j/max*(H-2*P);
      line(P,P,P,H-P,"#758995");line(P,H-P,W-P,H-P,"#758995");
      for(let i=0;i<=4;i++){const v=max*i/4;line(P,y(v),W-P,y(v),"#e0e8eb",1);text(v.toFixed(2),8,y(v)+4);}
      for(let i=1;i<history.length;i++)line(x(i-1),y(history[i-1]),x(i),y(history[i]),"#176c70",3);
      dot(x(history.length-1),y(history.at(-1)),"#c78323",5);text("迭代次数："+(history.length-1),W/2-50,H-11);text("训练代价 J",P,25);
    }
    function draw(){
      clear();if(view==="scatter")scatter();else if(view==="surface")surface();else trace();
      const j=Science.cost(points,w,b),grad=Science.gradient(points,w,b);stats.replaceChildren();
      [["训练代价",j],["斜率梯度",grad[0]],["截距梯度",grad[1]]].forEach(([name,value])=>{const box=el("div","stat");box.append(el("strong","",value.toFixed(3)),el("span","",name));stats.append(box);});
      result.textContent=`迭代 ${history.length-1} 次 · 留出示例 MAE ${Science.mae(validation,w,b).toFixed(3)}`;
      const t=el("table"),header=el("tr");
      ["输入 x","实测 y","预测 ŷ","残差 ŷ−y"].forEach(s=>header.append(el("th","",s)));t.append(header);
      points.forEach(([x,y])=>{const pred=Science.predict(x,w,b),row=el("tr");[x,y,pred,pred-y].forEach(v=>row.append(el("td","",v.toFixed(2))));t.append(row);});table.replaceChildren(t);
    }
    function pos(ev){const rect=plot.getBoundingClientRect();return [(ev.clientX-rect.left)*W/rect.width,(ev.clientY-rect.top)*H/rect.height];}
    plot.onpointerdown=ev=>{if(view!=="scatter")return;const [x,y]=pos(ev);drag=points.findIndex(p=>Math.hypot(px(p[0])-x,py(p[1])-y)<18);if(drag>=0){stop();plot.setPointerCapture(ev.pointerId);draw();}};
    plot.onpointermove=ev=>{if(drag<0||view!=="scatter")return;const [x,y]=pos(ev);points[drag]=[Math.max(0,Math.min(6,(x-P)/(W-2*P)*6)),Math.max(0,Math.min(12,(H-P-y)/(H-2*P)*12))];resetTrace();draw();};
    function release(){drag=-1;draw();}
    plot.onpointerup=release;plot.onpointercancel=release;
    resetTrace();draw();return stop;
  }
  window.Lab={mount};
})();
