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
  const sigmoid = z => 1/(1+Math.exp(-z));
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
  // 播放器与计算模型分离，切换实验由播放器清理动画和旁白。
  api.mount=(container,id,options)=>root.LessonFilm.mount(container,id,scenarios[id],options);
  if(typeof module!=="undefined")module.exports=api;else root.LabLessons=api;
})(typeof window==="undefined"?globalThis:window);
