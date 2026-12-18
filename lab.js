(function(){
  "use strict";
  function mount(container,api){
    const {el,button,card}=api;
    let view="fit",stepIndex=0,done=false,scene=null,canvasObserver=null,loadToken=0,disposed=false,drag=-1,timer=null,animation=0;
    const initial=[[1,2],[2,4],[3,4.8],[4,7],[5,8.5]];
    const fresh=()=>initial.map(p=>p.slice());
    let points=fresh(),w=0,b=1,rate=.03,history=[],sq=true,w1=.5,w2=.5,b3=0,t=0,threshold=3.6;
    let selected=0,points3=Array.from({length:18},(_,i)=>{const x=((i*7)%19-9)/3.5,z=((i*11+2)%19-9)/3.5;return [x,z,1.35*x+.7*z+2+Math.sin(i*4)*.65];});
    const points3Original=points3.map(p=>p.slice());
    const rings=Array.from({length:60},(_,i)=>{const cls=i>=30,a=i%30*Math.PI*2/30,r=(cls?2.3:.95)+Math.sin(i*2.7)*.12;return [r*Math.cos(a),r*Math.sin(a),Number(cls)];});
    const headers={fit:"散点与拟合",surface:"代价曲面",train:"梯度下降",plane:"多特征回归",lift:"非线性特征升维",projection:"多维数据投影"};
    const guides={
      fit:[["拖动一个观测点","按住任意蓝色散点并移动，观察残差与平方区域。"],["调节拟合线","改变斜率或截距，让直线更接近散点。"],["求最小二乘拟合","点击自动拟合，对比半均方代价。"]],
      surface:[["旋转代价曲面","拖动三维视图，查看斜率、截距与代价三个轴。"],["移动参数点","改变斜率和截距，观察橙色点在曲面上的位置。"],["找到较低代价","使用自动拟合，再观察橙色点。"]],
      train:[["进行一步更新","点击训练一步，观察参数和训练代价。"],["改变学习率","将学习率调高或调低，比较下一步的代价变化。"],["连续训练","启动连续训练，观察真实迭代轨迹。"]],
      plane:[["旋转三维数据","拖动视图，从不同角度查看散点与预测平面。"],["改变特征权重","分别调整两个权重，观察平面的倾斜。"],["改变一个观测值","选择数据点并调整其目标值，查看红色残差。"]],
      lift:[["观察二维分布","两类点形成内外两圈，直线难以完全分开。"],["增加一个新特征","点击升维演示，观察 φ=x₁²+x₂² 的坐标变化。"],["寻找分离平面","升维完成后调整阈值，观察两类点的分离。"]],
      projection:[["选择两个坐标轴","四维数据每条记录有四个特征，先选择两个查看。"],["切换投影坐标","改变横轴或纵轴，比较同一组数据的结构。"],["比较主成分投影","打开 PCA，观察全部特征共同形成的两个主成分和解释方差。"]]
    };
    const title=el("div","lab-head");title.append(el("h1","","算法实验室"),el("span","pill green","第 1–2 章"));container.append(title);
    const tabs=el("div","lab-tabs"),guide=el("section","lab-guide"),grid=el("div","lab-grid");
    const chartCard=card(),controlCard=card();controlCard.classList.add("lab-controls");grid.append(chartCard,controlCard);container.append(tabs,guide,grid);
    const foot=card("课堂独立实验");foot.style.marginTop="18px";
    for(const [name,file] of [["材料方向","第二章独立实验_材料方向.zip"],["电子方向","第二章独立实验_电子方向.zip"]]){
      const preview=document.documentElement.dataset.mode==="preview";const row=el("div","assignment"),a=el("a","secondary",preview?"下载模拟 CSV":"下载实验包");const actual=preview?(name==="材料方向"?"material-demo.csv":"electronics-demo.csv"):file;a.href="downloads/"+actual;a.download=actual;row.append(el("strong","",name),a);foot.append(row);
    }container.append(foot);
    let W=800,H=460,P=54;let plot,ctx,stats,notice,traceControls,sceneHost;
    const is3D=()=>["surface","plane","lift"].includes(view);
    const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
    function stop(){if(timer){clearInterval(timer);timer=null;}if(animation){cancelAnimationFrame(animation);animation=0;}}
    function resetHistory(){history=[Science.cost(points,w,b)];}
    function guideRender(){guide.replaceChildren();const g=guides[view],label=el("div");label.append(el("h2","",done?"本实验引导结束":g[stepIndex][0]),el("p","",done?"可以继续自由实验。":g[stepIndex][1]));
      const actions=el("div","guide-actions");if(done)actions.append(button("重新引导",()=>{stepIndex=0;done=false;guideRender();},"secondary"));else{actions.append(button("上一步",()=>{stepIndex=Math.max(0,stepIndex-1);guideRender();},"secondary"));actions.firstChild.disabled=stepIndex===0;actions.append(button(stepIndex===g.length-1?"结束引导":"跳过",()=>{if(stepIndex===g.length-1)done=true;else stepIndex++;guideRender();},"primary"));}guide.append(el("div","guide-icon",done?"✓":(stepIndex+1)+"/"+g.length),label,actions);
    }
    function progressAt(expected){if(!done&&stepIndex===expected){if(stepIndex===2)done=true;else stepIndex++;guideRender();}}
    function slider(label,min,max,step,value,callback){const row=el("div","slider-row"),l=el("label"),v=el("strong","",String(+value.toFixed(3))),input=el("input");input.type="range";Object.assign(input,{min,max,step,value});input.setAttribute("aria-label",label);l.append(el("span","",label),v);input.oninput=()=>{v.textContent=String(+Number(input.value).toFixed(3));callback(Number(input.value));};row.append(l,input);controlCard.append(row);return {set(n){input.value=n;v.textContent=String(+n.toFixed(3));}};}
    function tag(text,color){const s=el("span","",text);s.style.setProperty("--dot",color);return s;}
    function drawLine(x1,y1,x2,y2,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
    function drawText(s,x,y,color="#47636d"){ctx.font="15px system-ui";ctx.fillStyle=color;ctx.fillText(s,x,y);}
    function dot(x,y,color,r=7){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
    const px=x=>P+x/6*(W-P*2),py=y=>H-P-y/12*(H-P*2);
    function axes(xmax,ymax,xlabel,ylabel,xmin=0,ymin=0){ctx.fillStyle="#f5f9f8";ctx.fillRect(0,0,W,H);for(let i=0;i<=6;i++){const x=P+i*(W-2*P)/6,y=H-P-i*(H-2*P)/6;drawLine(x,P,x,H-P,"#d7e4e1",1);drawLine(P,y,W-P,y,"#d7e4e1",1);drawText(String(+(xmin+(xmax-xmin)*i/6).toFixed(1)),x-9,H-P+22);drawText(String(+(ymin+(ymax-ymin)*i/6).toFixed(2)),3,y+5);}drawLine(P,P,P,H-P,"#718d93");drawLine(P,H-P,W-P,H-P,"#718d93");drawText(xlabel,W/2-ctx.measureText(xlabel).width/2,H-6);drawText(ylabel,P,28);}
    function fitDraw(){axes(6,12,"输入 x","目标 y");ctx.save();ctx.beginPath();ctx.rect(P,P,W-2*P,H-2*P);ctx.clip();drawLine(px(0),py(b),px(6),py(6*w+b),"#e09533",4);for(const [x,y] of points){const predicted=w*x+b,dy=py(y)-py(predicted);if(sq){ctx.fillStyle="#d9676330";ctx.strokeStyle="#d9676370";ctx.fillRect(px(x),Math.min(py(y),py(predicted)),Math.abs(dy),Math.abs(dy));}ctx.setLineDash([5,4]);drawLine(px(x),py(y),px(x),py(predicted),"#c55a61",2);ctx.setLineDash([]);dot(px(x),py(y),"#3989c6",8);}ctx.restore();}
    function traceDraw(){const max=Math.max(.01,...history);axes(Math.max(1,history.length-1),max,"迭代次数","半均方代价 J");const x=i=>P+i/Math.max(1,history.length-1)*(W-2*P),y=j=>H-P-j/max*(H-2*P);for(let i=1;i<history.length;i++)drawLine(x(i-1),y(history[i-1]),x(i),y(history[i]),"#0e938e",3);dot(x(history.length-1),y(history.at(-1)),"#e09533");}
    const fourD=Array.from({length:75},(_,i)=>{const c=i%3,u=Math.sin(i*3.5),v=Math.cos(i*1.87);return {cls:c,x:[c*1.7+u,v+c*.4,u-v+c*.5,Math.sin(i*.6)+c*1.2]};});
    let ax=0,ay=1,projectPCA=false;const pca=Science.pca2(fourD.map(p=>p.x));
    function projectionDraw(){const coords=fourD.map((p,i)=>projectPCA?[...pca.coords[i],p.cls]:[p.x[ax],p.x[ay],p.cls]),xmin=Math.floor(Math.min(...coords.map(p=>p[0]))),xmax=Math.ceil(Math.max(...coords.map(p=>p[0]))),ymin=Math.floor(Math.min(...coords.map(p=>p[1]))),ymax=Math.ceil(Math.max(...coords.map(p=>p[1])));axes(xmax,ymax,projectPCA?"主成分 PC1":"特征 "+(ax+1),projectPCA?"主成分 PC2":"特征 "+(ay+1),xmin,ymin);for(const [x,y,c] of coords)dot(P+(x-xmin)/(xmax-xmin)*(W-2*P),H-P-(y-ymin)/(ymax-ymin)*(H-2*P),["#3989c6","#e09533","#0e938e"][c],6);}
    function metrics(items){stats.replaceChildren();for(const [label,value] of items){const d=el("div","stat");d.append(el("strong","",typeof value==="number"?value.toFixed(3):value),el("span","",label));stats.append(d);}}
    function render(){if(disposed)return;if(view==="fit")fitDraw();if(view==="train")traceDraw();if(view==="projection")projectionDraw();
      if(scene){if(view==="surface")scene.surface(points,w,b,Science.cost);if(view==="plane")scene.regression(points3,w1,w2,b3);if(view==="lift")scene.lift(rings,t,threshold);}
      if(["fit","surface","train"].includes(view)){const g=Science.gradient(points,w,b);metrics([["半均方代价",Science.cost(points,w,b)],["斜率梯度",g[0]],["截距梯度",g[1]]]);}
      if(view==="plane"){const J=points3.reduce((sum,[x,z,y])=>sum+(w1*x+w2*z+b3-y)**2,0)/(2*points3.length);metrics([["半均方代价",J],["特征","2"],["观测点",String(points3.length)]]);}
      if(view==="lift"){const hit=rings.filter(([x,z,c])=>Number(x*x+z*z>threshold)===c).length;metrics([["特征维数",t===1?"3":t===0?"2":"2→3"],["阈值 φ",threshold],["分离正确率",t===1?Math.round(hit/rings.length*100)+"%":"—"]]);}
      if(view==="projection")metrics([["原始维数","4"],["显示维数","2"],[projectPCA?"解释方差":"样本数",projectPCA?(pca.ratio*100).toFixed(1)+"%":String(fourD.length)]]);
    }
    function fit(){const mx=points.reduce((s,p)=>s+p[0],0)/points.length,my=points.reduce((s,p)=>s+p[1],0)/points.length;const d=points.reduce((s,p)=>s+(p[0]-mx)**2,0);if(d<1e-10){notice.textContent="所有横坐标相同，斜率不唯一。";return;}w=points.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/d;b=my-w*mx;resetHistory();traceControls?.w.set(w);traceControls?.b.set(b);render();progressAt(2);}
    function trainStep(){if(history.length>=1001){stop();notice.textContent="已达 1000 次迭代。";return;}const next=Science.step(points,w,b,rate);if(!Number.isFinite(next.cost)||next.cost>1e10){stop();notice.textContent="代价过大，训练已暂停。降低学习率后复位。";return;}w=next.w;b=next.b;history.push(next.cost);traceControls.w.set(w);traceControls.b.set(b);notice.textContent="迭代 "+(history.length-1)+" 次";render();}
    function switchView(id){stop();canvasObserver?.disconnect();canvasObserver=null;scene?.dispose();scene=null;loadToken++;view=id;stepIndex=0;done=false;guideRender();tabs.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.lab===id));chartCard.replaceChildren();controlCard.replaceChildren();chartCard.append(el("h2","",headers[id]));controlCard.append(el("h2","","操作参数"));stats=el("div","lab-stats");notice=el("div","small muted");const host=el("div","lab-view"+(is3D()?" three-view":""));chartCard.append(host);const legend=el("div","plot-key");chartCard.append(legend,stats);
      if(is3D()){sceneHost=host;host.append(el("p","lab-notice","正在准备三维视图…"));const token=loadToken;import("./core/scene3d.js?v=3.0.4").then(mod=>{if(disposed||token!==loadToken)return;host.replaceChildren();try{scene=mod.createScene(host);host.dataset.renderer="webgl";scene.reset();host.querySelector("canvas").addEventListener("pointerup",()=>progressAt(0));render();}catch(e){host.replaceChildren(el("p","lab-notice","当前设备无法初始化 WebGL。请启用浏览器硬件加速后重试。"));}}).catch(()=>{if(token===loadToken)host.replaceChildren(el("p","lab-notice","三维资源加载失败，请刷新后重试。"));});}
      else{plot=el("canvas");plot.setAttribute("aria-label",headers[id]);host.append(plot);
        let lastWidth=0;function sizePlot(){const width=Math.min(920,Math.max(280,Math.floor(host.clientWidth)));if(width===lastWidth)return false;lastWidth=width;W=width;H=W<500?300:460;P=W<500?50:54;const scale=Math.min(devicePixelRatio||1,2);plot.width=Math.round(W*scale);plot.height=Math.round(H*scale);ctx=plot.getContext("2d");ctx.scale(scale,scale);return true;}sizePlot();
        canvasObserver=new ResizeObserver(()=>{if(!disposed&&host.isConnected&&sizePlot())render();});canvasObserver.observe(host);
      }
      if(["fit","surface","train"].includes(id)){
        if(!history.length)resetHistory();
        traceControls={w:slider("斜率 w",-5,8,.01,w,v=>{w=v;resetHistory();render();progressAt(1);}),b:slider("截距 b",-10,15,.01,b,v=>{b=v;resetHistory();render();progressAt(1);})};
        if(id==="train")slider("学习率 α",0,.6,.005,rate,v=>{rate=v;progressAt(1);});
        const actions=el("div","actions");
        if(id==="train"){const play=button("连续训练",()=>{if(timer){stop();play.textContent="连续训练";}else{timer=setInterval(trainStep,250);play.textContent="暂停训练";progressAt(2);}},"secondary");actions.append(button("训练一步",()=>{trainStep();progressAt(0);},"primary"),play);}
        else actions.append(button("自动拟合",fit,"primary"));
        actions.append(button("复位参数",()=>{stop();w=0;b=1;rate=.03;resetHistory();switchView(id);},"secondary"),button("恢复数据",()=>{points=fresh();resetHistory();render();},"secondary"));
        if(id==="surface")actions.append(button("重置视角",()=>scene?.reset(),"secondary"));
        if(id==="fit"){const row=el("label","setting-row"),input=el("input","switch");input.type="checkbox";input.checked=sq;input.onchange=()=>{sq=input.checked;render();};row.append(el("span","","显示残差平方"),input);controlCard.append(row);legend.append(tag("观测","#3989c6"),tag("预测线","#e09533"),tag("残差","#c55a61"));
          const pos=e=>{const r=plot.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];};
          plot.onpointerdown=e=>{const [x,y]=pos(e);drag=points.findIndex(p=>Math.hypot(px(p[0])-x,py(p[1])-y)<22);if(drag>=0)plot.setPointerCapture(e.pointerId);};plot.onpointermove=e=>{if(drag<0)return;const [x,y]=pos(e);points[drag]=[clamp((x-P)/(W-2*P)*6,0,6),clamp((H-P-y)/(H-2*P)*12,0,12)];resetHistory();render();progressAt(0);};plot.onpointerup=plot.onpointercancel=()=>{drag=-1;};
        }else if(id==="surface")legend.append(tag("代价曲面","#0e938e"),tag("当前参数","#e09533"));else legend.append(tag("训练代价","#0e938e"));
        controlCard.append(actions,notice,el("p","small muted","J = Σ(ŷ−y)² / (2m)"));
      }else if(id==="plane"){
        slider("权重 w₁",-1,2.5,.01,w1,v=>{w1=v;render();progressAt(1);});slider("权重 w₂",-1,2.5,.01,w2,v=>{w2=v;render();progressAt(1);});slider("截距 b",-2,5,.01,b3,v=>{b3=v;render();});
        const select=el("select","text-input");points3.forEach((p,i)=>{const o=el("option","", "观测点 "+(i+1));o.value=i;select.append(o);});select.value=selected;select.onchange=()=>{selected=Number(select.value);obs.set(points3[selected][2]);};controlCard.append(select);
        const obs=slider("实测目标 y",-5,10,.05,points3[selected][2],v=>{points3[selected][2]=v;render();progressAt(2);});
        controlCard.append(button("恢复初始数据",()=>{points3=points3Original.map(p=>p.slice());w1=.5;w2=.5;b3=0;switchView(id);},"secondary"),button("重置视角",()=>scene?.reset(),"secondary"),el("p","small muted","ŷ = w₁x₁ + w₂x₂ + b"));legend.append(tag("观测点","#3989c6"),tag("预测平面","#0e938e"),tag("残差","#c55a61"));
      }else if(id==="lift"){
        const transform=slider("升维进度",0,1,.01,t,v=>{t=v;render();if(t===1){progressAt(0);progressAt(1);}});
        slider("分离阈值 φ",.5,6,.05,threshold,v=>{threshold=v;render();if(t===1)progressAt(2);});controlCard.append(button("升维演示",()=>{if(animation)cancelAnimationFrame(animation);const start=performance.now(),from=t===1?0:t;const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("no-motion");function frame(now){t=reduced?1:Math.min(1,from+(now-start)/1300);transform.set(t);render();if(t<1)animation=requestAnimationFrame(frame);else{animation=0;progressAt(0);progressAt(1);}}animation=requestAnimationFrame(frame);},"primary"),button("回到二维",()=>{stop();t=0;transform.set(t);render();},"secondary"),button("重置视角",()=>scene?.reset(),"secondary"),el("p","small muted","φ(x₁,x₂) = x₁² + x₂²"));legend.append(tag("内圈","#3989c6"),tag("外圈","#e09533"),tag("分离平面","#0e938e"));
      }else{
        const mode=el("label","setting-row"),modeSwitch=el("input","switch");modeSwitch.type="checkbox";modeSwitch.checked=projectPCA;modeSwitch.onchange=()=>{projectPCA=modeSwitch.checked;switchView("projection");};mode.append(el("strong","","PCA 主成分投影"),modeSwitch);controlCard.append(mode);for(const [label,value,cb] of [["横轴",ax,v=>ax=v],["纵轴",ay,v=>ay=v]]){const row=el("label","setting-row"),sel=el("select");for(let i=0;i<4;i++){const o=el("option","","特征 "+(i+1));o.value=i;sel.append(o);}sel.value=value;sel.disabled=projectPCA;sel.onchange=()=>{const next=Number(sel.value);if((label==="横轴"&&next===ay)||(label==="纵轴"&&next===ax)){sel.value=label==="横轴"?ax:ay;notice.textContent="两个轴必须不同";return;}cb(next);notice.textContent="";render();progressAt(0);progressAt(1);};row.append(el("strong","",label),sel);controlCard.append(row);}controlCard.append(notice,el("p","small muted","坐标投影保留所选特征；PCA 使用标准化后的全部四个特征，保留主要方差。"));legend.append(tag("类别 A","#3989c6"),tag("类别 B","#e09533"),tag("类别 C","#0e938e"));
      }
      render();
    }
    Object.entries(headers).forEach(([id,name])=>{const b=button(name,()=>switchView(id),"tab");b.dataset.lab=id;tabs.append(b);});resetHistory();switchView("fit");
    return ()=>{disposed=true;loadToken++;stop();canvasObserver?.disconnect();scene?.dispose();};
  }
  window.Lab={mount};
})();
