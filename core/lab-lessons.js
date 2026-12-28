(function(root) {
  "use strict";
  const legacy = {
    fit: ["02","散点与拟合"], surface: ["02","代价曲面"], train: ["02","梯度下降"],
    plane: ["02","多特征回归"], lift: ["03","非线性升维"], projection: ["01","多维数据投影"]
  };
  const links = {
    "ml-01-05":"projection","ml-01-06":"projection","ml-02-01":"fit","ml-02-02":"fit",
    "ml-02-03":"surface","ml-02-04":"train","ml-02-05":"train","ml-02-06":"plane","ml-02-07":"projection"
  };
  const sigmoid = z => 1/(1+Math.exp(-z)), clamp = (x,a,b)=>Math.min(b,Math.max(a,x));
  const fmt = x => Number(x.toFixed(3)).toString();
  const gini = (a,b) => a+b ? 1-(a/(a+b))**2-(b/(a+b))**2 : 0;
  const softmax = xs => { const m=Math.max(...xs), es=xs.map(x=>Math.exp(x-m)), sum=es.reduce((a,b)=>a+b,0); return es.map(x=>x/sum); };
  const metrics = (rows,t) => rows.reduce((m,[p,y]) => {m[p>=t?(y?"tp":"fp"):(y?"fn":"tn")]++;return m;},{tp:0,fp:0,fn:0,tn:0});
  const samples = [[.95,1],[.82,0],[.73,1],[.61,1],[.55,0],[.45,1],[.27,0],[.12,0]];
  // 每个演示共享同一计算模型，步骤变化仅改变可见的推导阶段。
  const scenarios = {
    sigmoid:{chapter:"03",title:"评分如何变成概率",topic:"3.1 逻辑回归",pages:"6–15",param:["评分 z",-6,6,.5,1],
      steps:z=>{const p=sigmoid(z);return [["输入线性评分","z = w·x + b",fmt(z)],["指数变换","e⁻ᶻ",fmt(Math.exp(-z))],["映射到概率","p = 1 / (1 + e⁻ᶻ)",fmt(p)]];},
      plot:z=>({curve:Array.from({length:61},(_,i)=>[-6+i*.2,sigmoid(-6+i*.2)]),point:[z,sigmoid(z)],bounds:[-6,6,0,1],axis:["评分 z","概率 p"]})},
    boundary:{chapter:"03",title:"概率阈值与边界",topic:"3.2 决策边界",pages:"17–30",param:["分类阈值 τ",.1,.9,.05,.5],
      steps:t=>{const z=Math.log(t/(1-t));return [["比较概率","p ≥ τ","τ = "+fmt(t)],["变换成评分","z ≥ ln(τ / (1−τ))","z ≥ "+fmt(z)],["求特征边界（z=x−2）","x ≥ 2 + ln(τ / (1−τ))","x ≥ "+fmt(2+z)]];},
      plot:t=>({curve:Array.from({length:61},(_,i)=>[-2+i*8/60,sigmoid(-4+i*8/60)]),point:[2+Math.log(t/(1-t)),t],bounds:[-2,6,0,1],axis:["输入 x","概率 p"],threshold:t})},
    bce:{chapter:"03",title:"交叉熵的导数",topic:"3.3 梯度训练",pages:"32–42",param:["评分 z",-4,4,.25,0],
      steps:z=>{const p=sigmoid(z);return [["真实标签 y = 1","p = σ(z)",fmt(p)],["损失","L = −ln p",fmt(-Math.log(p))],["分解局部导数","∂L/∂p = −1/p；∂p/∂z = p(1−p)",fmt(-1/p)+" × "+fmt(p*(1-p))],["链式法则","∂L/∂z = p−1",fmt(p-1)]];},
      plot:z=>({curve:Array.from({length:81},(_,i)=>{const v=-4+i*.1;return [v,-Math.log(sigmoid(v))]}),point:[z,-Math.log(sigmoid(z))],bounds:[-4,4,0,4.1],axis:["评分 z","损失 L"]})},
    regularization:{chapter:"03",title:"L2 正则化怎样改变梯度",topic:"3.4 正则化",pages:"44–53",param:["惩罚强度 λ",0,2,.1,.5],
      steps:l=>[["固定旧参数","w = 2，数据梯度 = −0.4","−0.4"],["新增惩罚","R = λw²/2",fmt(2*l)],["惩罚梯度","∂R/∂w = λw",fmt(2*l)],["合并并更新（α=0.1）","w′ = w − α(−0.4 + λw)",fmt(2-.1*(-.4+2*l))]],
      plot:l=>({bars:[["数据梯度",-.4],["惩罚梯度",2*l],["总梯度",-.4+2*l]]})},
    forward:{chapter:"04",title:"神经元的前向路径",topic:"4.1 人工神经元",pages:"6–17",param:["输入 x",-3,4,.25,2],
      steps:x=>[["输入与权重","x，w=2，b=−1",fmt(x)],["加权和","z = 2x−1",fmt(2*x-1)],["ReLU 激活","a = max(0,z)",fmt(Math.max(0,2*x-1))]],
      plot:x=>({curve:Array.from({length:71},(_,i)=>{const t=-3+i*.1;return [t,Math.max(0,2*t-1)]}),point:[x,Math.max(0,2*x-1)],bounds:[-3,4,0,7],axis:["输入 x","激活 a"]})},
    matrix:{chapter:"04",title:"一行乘一列",topic:"4.2 批量矩阵计算",pages:"19–30",param:["第一项输入 x₁",-3,4,.5,2],
      steps:x=>[["输入一行","X = [x₁, 3]",fmt(x)+", 3"],["权重列与偏置","W = [2, −1]ᵀ；b = 1","2, −1, 1"],["对应位置乘积","x₁×2；3×(−1)",fmt(2*x)+", −3"],["加和与激活","a = max(0, 2x₁−3+1)",fmt(Math.max(0,2*x-2))]],
      plot:x=>({bars:[["x₁w₁",2*x],["x₂w₂",-3],["偏置",1],["加权和",2*x-2]]})},
    softmax:{chapter:"04",title:"Softmax 的归一化",topic:"4.3 多分类",pages:"32–43",param:["第 1 类评分",-4,6,.5,2],
      steps:x=>{const a=[x,1,0],p=softmax(a),m=Math.max(...a);return [["三类评分","z = [z₁,1,0]",a.map(fmt).join("，")],["减去最大值","z′ = z − max(z)",a.map(v=>fmt(v-m)).join("，")],["指数并求和","S = Σ exp(z′)",fmt(a.reduce((s,v)=>s+Math.exp(v-m),0))],["各类概率","pₖ = exp(z′ₖ)/S",p.map(fmt).join("，")],["若真实类为 1","L = −ln p₁",fmt(-Math.log(p[0]))]];},
      plot:x=>({bars:softmax([x,1,0]).map((v,i)=>["类别 "+(i+1),v]),max:1})},
    backprop:{chapter:"04",title:"梯度如何回传",topic:"4.4 反向传播",pages:"45–56",param:["权重 w",-2,4,.25,1],
      steps:w=>{const a=2*w,r=a-5;return [["前向预测","ŷ = 2w",fmt(a)],["平方损失","L = (ŷ−5)²/2",fmt(r*r/2)],["损失到输出","∂L/∂ŷ = ŷ−5",fmt(r)],["输出到权重","∂ŷ/∂w = 2","2"],["链式梯度与更新","w′ = w−0.1×(ŷ−5)×2",fmt(w-.2*r)]];},
      plot:w=>({curve:Array.from({length:61},(_,i)=>{const x=-2+i*.1;return[x,(2*x-5)**2/2]}),point:[w,(2*w-5)**2/2],bounds:[-2,4,0,41],axis:["权重 w","损失 L"]})},
    metrics:{chapter:"05",title:"阈值与混淆矩阵",topic:"5.1 / 5.4 评价与偏斜分类",pages:"6–18、48–63",param:["报警阈值",.1,.95,.05,.5],
      steps:t=>{const m=metrics(samples,t),pre=m.tp+m.fp?fmt(m.tp/(m.tp+m.fp)):"未定义",rec=fmt(m.tp/(m.tp+m.fn));return [["设定行动规则","p ≥ τ","τ = "+fmt(t)],["核对真实标签","TP / FP / FN / TN",[m.tp,m.fp,m.fn,m.tn].join(" / ")],["精确率","TP / (TP + FP)",pre],["召回率","TP / (TP + FN)",rec]];},
      plot:t=>({matrix:metrics(samples,t)})},
    learningcurve:{chapter:"05",title:"读取学习曲线",topic:"5.2 偏差方差",pages:"20–33",param:["模拟训练样本数",10,200,10,40],
      steps:n=>{const tr=2-12/n,va=2+24/n;return [["模拟训练误差","E训练 = 2−12/n",fmt(tr)],["模拟验证误差","E验证 = 2+24/n",fmt(va)],["差距变化","E验证−E训练 = 36/n",fmt(va-tr)]];},
      plot:n=>({curves:[Array.from({length:20},(_,i)=>[10+i*10,2-12/(10+i*10)]),Array.from({length:20},(_,i)=>[10+i*10,2+24/(10+i*10)])],point:[n,2+24/n],bounds:[10,200,0,4.5],axis:["样本数 n","模拟误差"]})},
    erroranalysis:{chapter:"05",title:"错例改进的理论上界",topic:"5.3 错误分析",pages:"35–46",param:["完全修复的错例数",0,20,1,5],
      steps:n=>[["共 100 条验证样本","原错误数 20","80% 准确率"],["假设仅修复指定错例","剩余错误 = 20−k",fmt(20-n)],["最大可能改善","Δ准确率 = k/100",fmt(n)+" 个百分点"]],
      plot:n=>({bars:[["原准确率",.8],["假设修复后",.8+n/100]],max:1})},
    tree:{chapter:"06",title:"一条样本沿树预测",topic:"6.1 / 6.4 路径与验证",pages:"6–15、45–59",param:["温度（℃）",20,60,1,40],
      steps:x=>[["内部节点","温度 ≤ 40℃",fmt(x)+"℃"],["走入叶节点",x<=40?"左叶：正类比例 0.25":"右叶：正类比例 0.75",x<=40?"0.25":"0.75"],["行动阈值","p ≥ 0.5 时报警",x<=40?"不报警":"报警"]],
      plot:x=>({tree:x<=40?0:1})},
    gini:{chapter:"06",title:"一次基尼不纯度下降",topic:"6.2 分裂准则",pages:"17–30",param:["左叶正类个数（左叶 5 条）",0,5,1,4],
      steps:a=>{const l=gini(a,5-a),r=gini(5-a,a),gain=.5-(l+r)/2;return [["父节点 5 正、5 负","G = 1−Σpₖ²","0.5"],["计算左右叶","G左；G右",fmt(l)+"；"+fmt(r)],["按子节点比例加权","G分裂 = 0.5G左 + 0.5G右",fmt((l+r)/2)],["不纯度下降","ΔG = G父 − G分裂",fmt(gain)]];},
      plot:a=>({bars:[["父节点",.5],["左叶",gini(a,5-a)],["右叶",gini(5-a,a)],["下降",.5-gini(a,5-a)]],max:.5})},
    forest:{chapter:"06",title:"随机森林的投票",topic:"6.3 Bootstrap 与集成",pages:"32–36",param:["投正类的树数（共 5 棵）",0,5,1,3],
      steps:n=>[["树分别预测","5 棵树独立给出类别","正类票："+n],["集成投票","正类票占比 = k/5",fmt(n/5)],["多数投票","k ≥ 3 判为正类",n>=3?"正类":"负类"]],
      plot:n=>({bars:[["正类票",n],["负类票",5-n]],max:5})},
    boost:{chapter:"06",title:"梯度提升拟合残差",topic:"6.3 梯度提升",pages:"37–41",param:["学习率 η",0,1,.05,.5],
      steps:e=>[["已有预测","F₀ = 10；y = 14","10"],["计算负梯度（半平方损失）","r = y − F₀","4"],["假设新树完全拟合该残差","h₁ = 4","4"],["叠加新树","F₁ = F₀ + ηh₁",fmt(10+4*e)],["重新计算残差","r₁ = 14 − F₁",fmt(4-4*e)]],
      plot:e=>({bars:[["真实值",14],["旧预测",10],["新预测",10+4*e]],max:14})}
  };
  const entries = Object.entries(legacy).map(([id,[chapter,title]])=>({id,chapter,title,legacy:true})).concat(Object.entries(scenarios).map(([id,s])=>({id,chapter:s.chapter,title:s.title,topic:s.topic,pages:s.pages})));
  function resolve(id){return entries.find(e=>e.id===id);}
  function forChapter(ch){
    const order=ch==="03"?["sigmoid","boundary","lift","bce","regularization"]:ch==="06"?["tree","gini","forest","boost"]:null;
    const list=entries.filter(e=>e.chapter===ch);
    return order?list.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)):list;
  }
  function associated(unit){return unit?.lab || links[unit?.id] || null;}
  // 一个课时可关联主实验和补充实验，双向链接使用同一映射。
  function related(unit){
    const extra={"ml-03-02":["lift"],"ml-06-03":["forest"]};
    return [associated(unit),...(extra[unit?.id]||[])].filter(Boolean);
  }
  const api={legacy,scenarios,entries,resolve,forChapter,associated,related,sigmoid,gini,softmax,metrics};
  // 原生 SVG 只负责绘图，文本及控制由正常 DOM 提供，手机上可缩放布局。
  function chart(container, config, stage, el){
    container.replaceChildren();
    const NS="http://www.w3.org/2000/svg", svg=document.createElementNS(NS,"svg");
    svg.setAttribute("viewBox","0 0 560 280");svg.setAttribute("role","img");svg.setAttribute("aria-label","当前参数下的数学可视化");
    function draw(tag,attrs,content){const n=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));if(content!==undefined)n.textContent=content;svg.append(n);return n;}
    const line=(x1,y1,x2,y2,stroke="#cfdbdf",sw=1)=>draw("line",{x1,y1,x2,y2,stroke,"stroke-width":sw});
    const label=(x,y,value,attr={})=>draw("text",{x,y,fill:"#42566b","font-size":13,...attr},value);
    if(config.matrix){
      const m=config.matrix;label(300,20,"预测类别",{"text-anchor":"middle","font-weight":700});
      ["正类","负类"].forEach((x,i)=>label(220+i*170,43,x,{"text-anchor":"middle"}));
      ["真实正类","真实负类"].forEach((x,i)=>label(105,106+i*108,x,{"text-anchor":"end"}));
      [["TP",m.tp],["FN",m.fn],["FP",m.fp],["TN",m.tn]].forEach(([k,v],i)=>{const x=135+i%2*170,y=55+Math.floor(i/2)*108;draw("rect",{x,y,width:160,height:94,rx:12,fill:i===0||i===3?"#d6eee5":"#f9e5df"});label(x+80,y+25,k,{"text-anchor":"middle"});label(x+80,y+66,v,{"text-anchor":"middle","font-size":29,"font-weight":700});});
    }else if(config.tree!==undefined){
      const left=config.tree===0;
      line(280,90,145,165,left?"#098b80":"#d3dbe0",left?4:2);line(280,90,415,165,!left?"#098b80":"#d3dbe0",!left?4:2);
      [[190,25,180,65,"温度 ≤ 40℃",true],[65,165,160,68,"左叶 · 0.25",left],[335,165,160,68,"右叶 · 0.75",!left]].forEach(([x,y,w,h,t,on])=>{draw("rect",{x,y,width:w,height:h,rx:12,fill:on?"#d6eee5":"#edf1f3",stroke:on?"#098b80":"#d3dbe0","stroke-width":2});label(x+w/2,y+39,t,{"text-anchor":"middle","font-weight":700});});
      label(190,124,"是");label(367,124,"否");
    }else if(config.bars){
      const values=config.bars.map(b=>b[1]), lo=Math.min(0,...values),hi=Math.max(config.max||0,.01,...values),v=y=>236-(y-lo)/(hi-lo)*198,zero=v(0),space=500/values.length;
      line(37,zero,537,zero,"#9eafb8",2);
      config.bars.forEach(([name,val],i)=>{const x=40+i*space+space*.18,bw=space*.64, y=Math.min(v(val),zero);draw("rect",{x,y,width:bw,height:Math.max(2,Math.abs(v(val)-zero)),rx:7,fill:val<0?"#c86763":["#278d83","#7599d0","#e9ad54","#9b83c5"][i%4],opacity:i<=stage?1:.55});label(x+bw/2,val<0?Math.min(244,v(val)+15):Math.max(18,y-8),fmt(val),{"text-anchor":"middle","font-weight":700});label(x+bw/2,264,name,{"text-anchor":"middle","font-size":12});});
    }else{
      const [xmin,xmax,ymin,ymax]=config.bounds, px=x=>58+(x-xmin)/(xmax-xmin)*470,py=y=>236-(y-ymin)/(ymax-ymin)*199;
      for(let i=0;i<=4;i++){const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;line(px(x),37,px(x),236);line(58,py(y),528,py(y));label(px(x),255,fmt(x),{"text-anchor":"middle","font-size":11});label(49,py(y)+4,fmt(y),{"text-anchor":"end","font-size":11});}
      line(58,236,528,236,"#9eafb8",2);line(58,37,58,236,"#9eafb8",2);label(58,23,config.axis[1]);label(528,275,config.axis[0],{"text-anchor":"end"});
      (config.curves||[config.curve]).forEach((c,i)=>draw("polyline",{points:c.map(([x,y])=>px(x)+","+py(y)).join(" "),fill:"none",stroke:i?"#dd9a42":"#278d83",opacity:stage===0?.6:1,class:"deriv-curve","stroke-width":3.5,"stroke-linejoin":"round","stroke-linecap":"round"}));
      const [x,y]=config.point;line(px(x),236,px(x),py(y),"#dba451",2);line(58,py(y),px(x),py(y),"#dba451",2);draw("circle",{cx:px(x),cy:py(y),r:7,fill:"#e6a23d",stroke:"#fff","stroke-width":2});
    }
    container.append(svg);
    if(config.curves)container.append(el("p","small deriv-legend","绿线：训练误差　橙线：验证误差（教学模拟，非实测数据）"));
  }
  function mount(container,id,{el,button,motion=true}){
    const s=scenarios[id];if(!s)return ()=>{};
    let value=s.param[4],stage=0,timer=null,disposed=false;
    const layout=el("div","deriv-layout"),main=el("section","deriv-main"),aside=el("aside","deriv-aside");
    const heading=el("div","deriv-title");heading.append(el("h2","",s.title),el("span","small",s.topic+" · PPT "+s.pages+" 页"));main.append(heading);
    const diagram=el("div","deriv-diagram"),flow=el("div","deriv-flow"),steps=el("ol","deriv-steps"), controls=el("div","deriv-controls"), count=el("span","deriv-count");
    const prev=button("上一步",()=>{stop();stage=Math.max(0,stage-1);render();},"secondary");
    const next=button("下一步",()=>{stop();stage=Math.min(s.steps(value).length-1,stage+1);render();},"primary");
    const play=button("自动演示",()=>{if(timer){stop();render();return;}stage=0;render();timer=setInterval(()=>{if(disposed){stop();return;}stage++;if(stage>=s.steps(value).length-1){stage=s.steps(value).length-1;stop();}render();},motion?1800:2300);render();},"secondary");
    controls.append(prev,count,play,next);
    main.append(diagram);
    if(id==="backprop")main.append(flow);
    main.append(steps,controls);
    const param=el("section","deriv-panel"),head=el("div","deriv-param-head"),reading=el("strong","",fmt(value)),range=el("input","deriv-range");
    range.type="range";range.min=s.param[1];range.max=s.param[2];range.step=s.param[3];range.value=value;range.setAttribute("aria-label",s.param[0]);
    range.oninput=()=>{stop();value=Number(range.value);render();};
    head.append(el("label","",s.param[0]),reading);
    param.append(el("h3","","操作参数"),head,range,button("恢复初始参数",()=>{stop();value=s.param[4];range.value=value;stage=0;render();},"secondary"));
    const note=el("section","deriv-panel deriv-note");note.append(el("h3","","本步知识点"));
    const detail=el("div","deriv-detail");note.append(detail);
    if(id==="backprop"){
      const source=el("a","deriv-source","教师参考视频 · 反向传播 ↗");
      source.href="https://www.youtube.com/watch?v=IN2XmBhILt4";source.target="_blank";source.rel="noopener noreferrer";note.append(source);
    }
    aside.append(param,note);layout.append(main,aside);container.append(layout);
    function stop(){clearInterval(timer);timer=null;}
    function render(){
      const rows=s.steps(value);stage=clamp(stage,0,rows.length-1);reading.textContent=fmt(value);count.textContent=(stage+1)+" / "+rows.length;prev.disabled=stage===0;next.disabled=stage===rows.length-1;play.textContent=timer?"暂停":"自动演示";
      steps.replaceChildren();rows.forEach(([label,formula,result],i)=>{const li=el("li","deriv-step "+(i===stage?"current":i<stage?"done":"pending"));const b=button(String(i+1),()=>{stop();stage=i;render();},"deriv-step-index");b.setAttribute("aria-label","跳至步骤 "+(i+1));li.append(b,el("div","deriv-step-body"));li.lastChild.append(el("strong","",label),el("div","deriv-formula",i<=stage?formula:"尚未展开"));if(i<=stage)li.append(el("b","deriv-result",result));steps.append(li);});
      detail.replaceChildren(el("strong","",rows[stage][0]),el("p","deriv-formula",rows[stage][1]),el("b","deriv-result",rows[stage][2]));
      if(id==="backprop"){
        // 前向计算从左向右，反传局部导数从右向左；当前计算节点保持高亮。
        const active=stage===0?1:stage===1?2:stage===2?1:0;
        flow.replaceChildren();
        flow.append(el("span","deriv-flow-caption",stage<2?"前向计算 →":"← 梯度回传"));
        const nodes=el("div","deriv-flow-nodes");
        [["权重 w",fmt(value)],["预测 ŷ",fmt(2*value)],["损失 L",fmt((2*value-5)**2/2)]].forEach(([label,num],i)=>{
          if(i)nodes.append(el("span","deriv-flow-arrow",stage<2?"→":"←"));
          const node=el("div","deriv-flow-node"+(active===i?" active":""));
          node.append(el("small","",label),el("b","",num));nodes.append(node);
        });flow.append(nodes);
      }
      chart(diagram,s.plot(value),stage,el);
    }
    render();return ()=>{disposed=true;stop();};
  }
  api.mount=mount;
  if(typeof module!=="undefined")module.exports=api;else root.LabLessons=api;
})(typeof window==="undefined"?globalThis:window);
