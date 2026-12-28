(function(root) {
  "use strict";
  const W=960,H=540;
  const C={paper:"#fdfbf5",ink:"#203b4a",muted:"#68818a",grid:"#dbe5e3",teal:"#167f76",blue:"#3376ad",gold:"#d58a26",red:"#c34c55",green:"#54833e",pale:"#e3f0e9",white:"#fff"};
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const lerp=(a,b,p)=>a+(b-a)*p, f=x=>String(Number(x.toFixed(3)));
  const sigmoid=x=>1/(1+Math.exp(-x));
  const softmax=xs=>{const m=Math.max(...xs),a=xs.map(x=>Math.exp(x-m)),s=a.reduce((s,x)=>s+x,0);return a.map(x=>x/s);};
  const gini=a=>1-(a/5)**2-((5-a)/5)**2;
  // 原创中文讲解，每一句对应一段连续动画，而不是一页幻灯片。
  const scripts={
    sigmoid:["模型的原始评分可以小于零，也可以大于一。我们怎么把它变成概率呢？","把评分放进 S 形函数。评分越大，曲线越靠近一，但永远不会超过一。","现在把评分从负数推到正数。看看橙色的小点，概率跟着改变了。","评分为零时概率恰好为零点五。再把评分移到当前参数，看看计算结果。"],
    boundary:["假设模型的评分是输入减二。蓝线表示样本属于正类的概率。","先在百分之五十处画一条水平线。交点投影到横轴，就是分类边界。","提高阈值，水平线向上走，边界也向右移动。分类变得更严格。","移动到当前阈值。由概率反解评分，就能求出这条边界的位置。"],
    bce:["这里真实类别是一。预测概率越接近一，模型就越有信心。","我们用负对数度量损失。概率很小的时候，错误会受到更大的惩罚。","但评分并没有直接进入损失。它先经过 Sigmoid，再经过负对数。","沿着计算路径反向求导。负一除以概率，乘上概率与一减概率的乘积。","中间的概率因子抵消了。最后只剩下预测概率减一，这就是评分的梯度。"],
    regularization:["假设当前权重是二，数据损失的梯度是负零点四。只看数据，更新会让权重增大。","现在加入 L2 惩罚。权重越大，额外的平方惩罚也越大。","惩罚的梯度等于惩罚强度乘权重。看，两支梯度箭头指向相反方向。","将两支箭头首尾相接，得到总梯度。用学习率零点一更新权重。"],
    forward:["一个神经元接收输入。我们让它乘以权重二，再加偏置负一。","两个运算合并成加权和。数字顺着箭头传到激活函数。","ReLU 像一道门：负数变成零，正数原样通过。","把输入从负数推回当前值。注意折线在零点五处转折，输出随输入变化。"],
    matrix:["矩阵乘法不是把两个矩阵里的所有数字随意相乘。先取输入的一行和权重的一列。","把对应的两对数字拉出来，分别相乘。注意每个输入必须对应自己的权重。","两个乘积再加起来，然后加上偏置一，得到一个加权和。","最后经过 ReLU。如果加权和小于零，输出就是零；否则保持原值。"],
    softmax:["三个类别各有一个评分。评分可以是负数，因此还不能直接当成概率。","先找到最大评分，并从每个评分中减去它。相对差距没有改变。","对移位后的评分取指数，所有结果都变成正数。","再把每一项除以总和。三根柱子的高度现在加起来恰好是一。","如果真实类别是第一类，我们取其概率的负对数作为损失。"],
    backprop:["假设一个样本的输入是二，实测目标是五。我们先用最简单的模型，预测值等于权重乘输入。","看橙色的预测点和蓝色的实测点，虚线就是预测误差。把误差平方，再除以二，得到损失。","改变权重，预测线会转动，损失也会改变。把每个权重对应的损失画出来，就是这条曲线。","现在回到初始权重。损失没有直接依赖权重，而是通过预测值建立联系。","先从损失往回走。对预测值求导，平方的二和分母的二抵消，留下预测减真实值。","继续向左走。预测等于二乘权重，所以预测对权重的导数就是二。","用链式法则，把这两个局部导数相乘，就得到损失对权重的梯度。","梯度告诉我们曲线的斜率。沿着梯度的反方向，用学习率零点一更新权重。","预测线转到更新后的位置。如果还有误差，橙色点会更接近蓝色点，损失也会减小。","再更新一次。每次都重新计算梯度，模型会逐步靠近最优权重。如果已达到最优，权重就保持不变。"],
    metrics:["八个样本已经获得预测概率。绿色表示真实正类，蓝色表示真实负类。","把概率与阈值比较，逐个样本移动到混淆矩阵中。横向是预测结果，纵向是真实结果。","这时，左上角和右下角是正确分类，另两个格子是错误分类。","改变阈值，样本会重新进入相应格子。不是重新训练模型，只是改变决策规则。","在这些格子里数出真正例。精确率是预测为正的样本中有多少是真的；召回率是实际为正的样本中找到了多少。"],
    learningcurve:["这是一个教学用的模拟学习曲线，并非真实训练记录。绿线是训练误差，橙线是验证误差。","增加训练样本时，两条曲线逐渐靠近。注意，这只是本例设定的变化趋势。","把样本数移到当前设定，观察训练和验证误差之间的距离。","假如真实实验出现这种走势，可以考虑增加数据。但必须在独立验证集上检查。"],
    erroranalysis:["想象验证集有一百个样本。红色的二十个是预测错误，绿色的八十个预测正确。","我们圈出准备完全修复的错例。这里假设其他样本的预测保持不变。","将圈出的红点逐个变成绿点。每修复一个样本，准确率就增加一个百分点。","比较修改前后的准确率。这是指定错例完全修复时的理论改善，不是实际训练成绩。"],
    tree:["决策树不需要同时执行所有分支。一个样本先到根节点，根据温度作出判断。","如果温度不超过四十，就走左边；否则走右边。看看样本沿哪条路径移动。","到达叶节点后，使用叶节点内的正类比例作为预测概率。","在这个例子中，概率达到零点五就报警。改一改温度，观察路径怎样切换。"],
    gini:["父节点有十个样本，五个正类，五个负类。两种颜色各占一半，此时基尼不纯度是零点五。","按某个特征把样本分到左右两个子节点。观察两种颜色是否被更好地分开。","分别算出左右子节点的基尼不纯度。因为两边各有五条样本，所以权重都是一半。","用父节点的不纯度减去加权后的不纯度。下降越大，这次分裂越能减少类别混杂。"],
    forest:["随机森林中的每棵树都能单独输出预测。这里让五棵树对同一个样本分类。","观察各棵树的票依次送进两个投票箱。绿色代表正类，蓝色代表负类。","数出两个箱子的票数，再将正类票数除以五，就得到正类票的比例。","五棵树中，至少三棵投正类才形成多数。注意，投票比例不一定是校准后的真实概率。"],
    boost:["真实目标值是十四，而已有模型预测为十。两者之间还差四。","对于半平方损失，残差刚好是预测值处的负梯度。让一棵新树学习这个残差。","假设新树恰好预测出四。我们不必一次加上全部修正值，而是乘以学习率。","把修正值加回已有预测。看橙色预测点离蓝色的真实点越来越近。","重新测量残差。下一轮还可以继续拟合剩下的误差。"]
  };
  // 时间轴以讲解语速估算每句时长，支持定位到任意一帧。
  function timeline(id){let end=0;return scripts[id].map(caption=>{const start=end;end+=Math.max(5.8,caption.length/4.2+1.2);return {start,end,caption};});}
  function frameState(id,time){const cues=timeline(id),duration=cues.at(-1).end,t=clamp(time,0,duration);let i=cues.findIndex(c=>t<c.end);if(i<0)i=cues.length-1;const cue=cues[i];return {i,p:clamp((t-cue.start)/(cue.end-cue.start)),q:i+clamp((t-cue.start)/(cue.end-cue.start)),cue,duration,time:t};}
  const backMath=w=>{const y=2*w,r=y-5,L=r*r/2,g=2*r,next=w-.1*g;return {w,y,r,L,g,next};};
  // 画布采用固定逻辑坐标，适配高分屏与任意显示大小。
  function painter(ctx) {
    function txt(s,x,y,size=26,color=C.ink,align="left",weight=600,opacity=1){ctx.save();ctx.globalAlpha=clamp(opacity);ctx.font=weight+" "+size+"px 'Microsoft YaHei','PingFang SC','Noto Sans CJK SC',system-ui,sans-serif";ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(String(s),x,y);ctx.restore();}
    function line(x1,y1,x2,y2,color=C.grid,width=2,progress=1,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(lerp(x1,x2,clamp(progress)),lerp(y1,y2,clamp(progress)));ctx.stroke();ctx.restore();}
    function dot(x,y,r=8,color=C.teal,opacity=1){ctx.save();ctx.globalAlpha=clamp(opacity);ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.restore();}
    function rect(x,y,w,h,fill,stroke=null,r=12){ctx.save();ctx.beginPath();ctx.roundRect(x,y,Math.max(0,w),Math.max(0,h),r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}ctx.restore();}
    function arrow(x1,y1,x2,y2,color=C.teal,p=1,width=4){p=clamp(p);const x=lerp(x1,x2,p),y=lerp(y1,y2,p),a=Math.atan2(y2-y1,x2-x1);line(x1,y1,x2,y2,color,width,p);if(p>.05){line(x,y,x-12*Math.cos(a-.55),y-12*Math.sin(a-.55),color,width);line(x,y,x-12*Math.cos(a+.55),y-12*Math.sin(a+.55),color,width);}}
    function trace(points,color,progress=1,width=4){const n=(points.length-1)*clamp(progress);ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="round";ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<=Math.floor(n);i++)ctx.lineTo(...points[i]);if(n%1&&Math.ceil(n)<points.length){const a=points[Math.floor(n)],b=points[Math.ceil(n)];ctx.lineTo(lerp(a[0],b[0],n%1),lerp(a[1],b[1],n%1));}ctx.stroke();ctx.restore();}
    function node(x,y,label,value,color=C.teal){rect(x-91,y-48,182,96,C.white,color,18);txt(label,x,y-21,21,C.muted,"center");txt(value,x,y+16,34,color,"center",750);}
    function axis(x,y,w,h,xmin,xmax,ymin,ymax,xname,yname,ticks=4){const px=v=>x+(v-xmin)/(xmax-xmin)*w,py=v=>y+h-(v-ymin)/(ymax-ymin)*h;
      for(let i=0;i<=ticks;i++){const xx=lerp(xmin,xmax,i/ticks),yy=lerp(ymin,ymax,i/ticks);line(px(xx),y,px(xx),y+h);line(x,py(yy),x+w,py(yy));txt(f(xx),px(xx),y+h+20,17,C.muted,"center",450);txt(f(yy),x-12,py(yy),17,C.muted,"right",450);}
      line(x,y,x,y+h,C.muted,2);line(x,y+h,x+w,y+h,C.muted,2);txt(yname,x,y-20,21,C.ink);txt(xname,x+w,y+h+44,20,C.ink,"right");
      function curve(fn,color,progress=1){trace(Array.from({length:101},(_,i)=>{const v=lerp(xmin,xmax,i/100);return [px(v),py(fn(v))];}),color,progress);}
      function point(a,b,color=C.gold){dot(px(a),py(b),12,C.white);dot(px(a),py(b),8,color);}
      function guides(a,b,color=C.gold){line(px(a),y+h,px(a),py(b),color,2,1,[5,5]);line(x,py(b),px(a),py(b),color,2,1,[5,5]);}
      return {px,py,curve,point,guides};
    }
    function heading(s){txt(s,44,39,29,C.ink,"left",750);line(44,65,916,65,C.grid,1);}
    function bottom(s,color=C.ink){rect(44,451,872,66,"#edf3ef",null,10);txt(s,480,484,30,color,"center",700);}
    return {txt,line,dot,rect,arrow,trace,node,axis,heading,bottom};
  }
  const reveal=(q,n)=>ease((q-n)*1.6);
  const fade=(q,n)=>clamp((q-n)*3);
  const travel=(q,n)=>ease(q-n);
  // 反向传播用同一个样本贯穿预测、损失、局部导数和两次更新。
  function backprop(d,q,w){
    const {txt,line,dot,arrow,axis,node,heading,bottom}=d,b=backMath(w),b1=backMath(b.next);
    const current=q>=9?lerp(b.next,b1.next,travel(q,9)):q>=8?b.next:q>=7?lerp(w,b.next,travel(q,7)):w;
    const m=backMath(current);
    if(q<3||q>=7){
      heading(q<3?"一个预测值怎样产生误差？":"沿损失曲线更新权重");
      const a=axis(84,111,380,260,0,3,-6,12,"输入 x","目标 y",3);
      const k=q>=2&&q<3?lerp(w,2.5,Math.sin(Math.PI*clamp(q-2))):current,n=backMath(k);
      a.curve(x=>k*x,C.teal,reveal(q,0));a.point(2,5,C.blue);txt("实测 5",a.px(2)+15,a.py(5)-16,20,C.blue);
      a.point(2,n.y,C.gold);txt("预测 "+f(n.y),a.px(2)+15,a.py(n.y)+17,20,C.gold);
      if(q>=1)line(a.px(2),a.py(5),a.px(2),a.py(lerp(5,n.y,reveal(q,1))),C.red,4,1,[7,5]);
      if(q<2){
        txt("ŷ = w × 2",690,155,34,C.teal,"center");txt("w = "+f(w),690,209,30,C.ink,"center");
        if(q>=1){txt("误差  "+f(n.r),690,265,28,C.red,"center",650,fade(q,1));txt("L = ½(ŷ − 5)²",690,319,29,C.ink,"center",650,fade(q,1.4));txt("= "+f(n.L),690,370,38,C.red,"center",750,fade(q,1.65));}
      }else{
        const a2=axis(563,111,320,260,-2,4,0,41,"权重 w","损失 L",3);
        a2.curve(t=>backMath(t).L,C.red,q<3?reveal(q,2):1);a2.point(current,m.L,C.gold);
        if(q<3){a2.point(k,n.L,C.gold);a2.guides(k,n.L);}
        if(q>=7){a2.point(w,b.L,C.muted);a2.point(b.next,b1.L,C.teal);const dx=.3,lo=clamp(w-dx,-2,4),hi=clamp(w+dx,-2,4);line(a2.px(lo),a2.py(clamp(b.L+b.g*(lo-w),0,41)),a2.px(hi),a2.py(clamp(b.L+b.g*(hi-w),0,41)),C.gold,3);if(Math.abs(current-w)>.001)arrow(a2.px(w),a2.py(b.L),a2.px(current),a2.py(m.L),C.teal,1,3);}
      }
      bottom(q<1?"ŷ = "+f(b.y)+"　（权重 w = "+f(w)+"）":q<2?"L = "+f(n.L):q<3?"改变 w，损失随之改变":q<8?"w′ = "+f(w)+" − 0.1 × ("+f(b.g)+") = "+f(b.next):"w = "+f(current)+"　　L = "+f(m.L),q>=7?C.teal:C.ink);
    }else{
      heading(q<4?"损失依赖于预测，预测依赖于权重":"反向传播：沿计算图回传导数");
      node(165,158,"权重 w",f(w),C.teal);node(480,158,"预测 ŷ",f(b.y),C.blue);node(795,158,"损失 L",f(b.L),C.red);
      arrow(260,158,384,158,C.teal,reveal(q,3));arrow(575,158,699,158,C.teal,reveal(q,3.3));
      if(q>=4){arrow(699,222,575,222,C.red,reveal(q,4));dot(lerp(699,575,travel(q,4)),222,8,C.red);txt("∂L/∂ŷ",640,255,25,C.red,"center",650,fade(q,4));}
      if(q>=5){arrow(384,222,260,222,C.blue,reveal(q,5));dot(lerp(384,260,travel(q,5)),222,8,C.blue);txt("∂ŷ/∂w",320,255,25,C.blue,"center",650,fade(q,5));}
      if(q>=4)txt("ŷ − 5 = "+f(b.r),lerp(650,570,travel(q,6)),330,32,C.red,"center",700,fade(q,4.2));
      if(q>=5)txt("2",lerp(320,755,travel(q,6)),330,32,C.blue,"center",700,fade(q,5.2));
      if(q>=6){txt("∂L/∂w =",245,330,34,C.ink,"center",700,fade(q,6));txt("×",675,330,33,C.ink,"center",700,fade(q,6.4));}
      bottom(q<4?"w → ŷ → L":q<5?"∂L/∂ŷ = ½ × 2(ŷ − 5) = "+f(b.r):q<6?"∂ŷ/∂w = 2": "∂L/∂w = ("+f(b.r)+") × 2 = "+f(b.g),q>=4?C.red:C.ink);
    }
  }
  function sigmoidScene(d,q,z){
    const {txt,axis,heading,bottom,node,arrow,rect}=d;heading("从任意实数到 0～1 之间的概率");
    const a=axis(85,115,475,270,-6,6,0,1,"评分 z","概率 p");
    let k=q<2?0:q<3?lerp(-5,5,travel(q,2)):lerp(5,z,travel(q,3));const p=sigmoid(k);
    if(q>=1)a.curve(sigmoid,C.teal,reveal(q,1));
    if(q>=1){a.guides(k,p);a.point(k,p);}
    node(753,150,"评分 z",f(k),C.blue);arrow(753,204,753,236,C.teal,reveal(q,1));node(753,299,"概率 p",f(p),C.teal);
    rect(662,368,182,15,C.grid);rect(662,368,182*p*reveal(q,1),15,C.teal);
    txt(q<1?"z = w·x + b":"σ(z)",753,420,22,C.muted,"center");bottom(q<1?"原始评分不限于 0～1":"p = 1 / (1 + e⁻ᶻ) = "+f(p),C.teal);
  }
  function boundary(d,q,t){
    const {txt,line,dot,axis,heading,bottom}=d;heading("一条阈值怎样改变分类边界");
    const a=axis(90,115,790,245,-2,6,0,1,"输入 x","正类概率 p");
    a.curve(x=>sigmoid(x-2),C.teal,reveal(q,0));
    const tau=q<2?.5:q<3?lerp(.5,.8,travel(q,2)):lerp(.8,t,travel(q,3)),border=2+Math.log(tau/(1-tau));
    if(q>=1){line(90,a.py(tau),880,a.py(tau),C.gold,3,reveal(q,1),[8,5]);line(a.px(border),a.py(tau),a.px(border),375,C.red,4,reveal(q,1.35),[7,4]);a.point(border,tau);txt("τ = "+f(tau),866,a.py(tau)-18,24,C.gold,"right");}
    [-1,0,1,2,3,4,5].forEach(x=>dot(a.px(x),418,9,q<1?C.muted:x>=border?C.teal:C.blue));
    bottom(q<1?"p = σ(x − 2)":"x 边界 = 2 + ln(τ / (1 − τ)) = "+f(border),C.teal);
  }
  function bce(d,q,z){
    const {txt,line,axis,heading,bottom,node,arrow}=d,p=sigmoid(z),L=-Math.log(p);
    if(q<2){heading("真实标签为 1，置信度怎样影响损失？");
      const a=axis(85,112,520,265,.01,1,0,5,"概率 p","损失 L");
      const prob=q<1?lerp(.15,p,travel(q,0)):lerp(p,.02,Math.sin(Math.PI*clamp(q-1)));
      if(q>=1)a.curve(x=>-Math.log(x),C.red,reveal(q,1));
      a.guides(prob,-Math.log(prob));a.point(prob,-Math.log(prob));
      node(765,156,"预测概率",f(prob),C.teal);node(765,305,"损失",f(-Math.log(prob)),C.red);
      bottom("L = −ln p = "+f(-Math.log(prob)),C.red);
    }else{
      heading("反向求导：把复合函数拆开");
      node(160,145,"评分 z",f(z),C.blue);node(480,145,"概率 p",f(p),C.teal);node(800,145,"损失 L",f(L),C.red);
      arrow(255,145,385,145,C.blue,reveal(q,2));arrow(575,145,705,145,C.teal,reveal(q,2.3));
      if(q>=3){arrow(705,217,575,217,C.red,reveal(q,3));arrow(385,217,255,217,C.teal,reveal(q,3.3));txt("p(1−p)",326,269,29,C.teal,"center");txt("−1/p",634,269,29,C.red,"center");}
      if(q>=4){txt("−1",250,361,35,C.red,"center");txt("/",289,361,35,C.ink,"center");txt("p",323,361,35,C.red,"center");txt("×",385,361,35,C.ink,"center");txt("p",440,361,35,C.teal,"center");txt("(1−p)",535,361,35,C.teal,"center");line(307,374,337,345,C.gold,4,reveal(q,4));line(425,374,455,345,C.gold,4,reveal(q,4));txt("= p−1",726,361,35,C.ink,"center",750,fade(q,4.5));}
      bottom(q<3?"z → p → L":q<4?"∂L/∂z = (−1/p) × p(1−p)":"∂L/∂z = p − 1 = "+f(p-1),C.red);
    }
  }
  function regularization(d,q,l){
    const {txt,line,arrow,axis,heading,bottom,node}=d;heading("L2 正则化：两种梯度如何合成");
    const lambda=l*reveal(q,1),penalty=2*lambda,total=-.4+penalty,scale=105,origin=435;
    line(85,270,885,270,C.grid,3);for(let i=-3;i<=4;i++){line(origin+i*scale,263,origin+i*scale,277,C.muted);txt(i,origin+i*scale,297,20,C.muted,"center");}
    arrow(origin,160,origin-.4*scale,160,C.blue,reveal(q,0),7);txt("数据梯度 −0.4",origin-30,129,27,C.blue,"center");
    if(q>=1){txt("R = λw²/2　　λ = "+f(lambda),480,97,25,C.red,"center");arrow(origin,218,origin+penalty*scale,218,C.red,reveal(q,2),7);txt("惩罚梯度 "+f(penalty),665,190,25,C.red,"center",650,fade(q,2));}
    if(q>=3){arrow(origin-.4*scale,347,origin+total*scale,347,C.red,reveal(q,3),5);arrow(origin,392,origin+total*scale,392,C.teal,reveal(q,3.3),7);txt("合计 "+f(total),480,428,27,C.teal,"center");}
    bottom(q<1?"只看数据：w′ = 2.04":q<3?"∂R/∂w = λw = "+f(penalty):"w′ = 2 − 0.1 × ("+f(total)+") = "+f(2-.1*total),C.teal);
  }
  function forward(d,q,x){
    const {txt,arrow,node,axis,heading,bottom,dot}=d;heading("一个神经元怎样计算输出");
    const input=q<3?x:lerp(-2,x,travel(q,3)),z=2*input-1,a=Math.max(0,z);
    node(150,146,"输入 x",f(input),C.blue);node(480,146,"加权和 z",q<1?"?":f(z),C.gold);node(810,146,"输出 a",q<2?"?":f(a),C.teal);
    arrow(245,146,385,146,C.blue,reveal(q,0));txt("×2 −1",315,118,23,C.blue,"center");
    dot(lerp(245,385,travel(q,1)),146,8,C.blue,fade(q,1));arrow(575,146,715,146,C.teal,reveal(q,2));txt("ReLU",645,118,23,C.teal,"center");
    if(q>=2)dot(lerp(575,715,travel(q,2)),146,8,C.gold);
    const g=axis(192,244,575,129,-3,4,0,7,"输入 x","a",2);
    if(q>=2){g.curve(x=>Math.max(0,2*x-1),C.teal,reveal(q,2));g.guides(input,a);g.point(input,a);}
    bottom(q<1?"z = 2x − 1":q<2?"z = "+f(z):"a = max(0, "+f(z)+") = "+f(a),C.teal);
  }
  function matrix(d,q,x){
    const {txt,line,arrow,rect,heading,bottom}=d;heading("矩阵乘法：对应位置相乘，再求和");
    function cell(cx,cy,v,col){rect(cx-47,cy-36,94,72,C.white,col,8);txt(v,cx,cy,31,col,"center",750);}
    txt("输入行 X",240,102,25,C.blue,"center");cell(185,159,f(x),C.blue);cell(295,159,3,C.blue);
    txt("权重列 W",674,102,25,C.teal,"center");cell(674,159,2,C.teal);cell(674,249,-1,C.teal);
    if(q>=1){const p=travel(q,1);cell(lerp(185,170,p),lerp(159,315,p),f(x),C.blue);cell(lerp(674,280,p),lerp(159,315,p),2,C.teal);cell(lerp(295,550,p),lerp(159,315,p),3,C.blue);cell(lerp(674,660,p),lerp(249,315,p),-1,C.teal);txt("×",225,315,26,C.ink,"center",700,fade(q,1.5));txt("×",605,315,26,C.ink,"center",700,fade(q,1.5));}
    if(q>=2){txt(f(2*x),225,403,33,C.blue,"center");txt("−3",605,403,33,C.teal,"center");arrow(277,403,445,403,C.blue,reveal(q,2));arrow(553,403,490,403,C.teal,reveal(q,2));txt("Σ",467,403,32,C.gold,"center");}
    bottom(q<1?"X × W":q<2?f(x)+" × 2　　与　　3 × (−1)":q<3?"z = "+f(2*x)+" − 3 + 1 = "+f(2*x-2):"ReLU("+f(2*x-2)+") = "+f(Math.max(0,2*x-2)),C.teal);
  }
  function softmaxScene(d,q,x){
    const {txt,line,rect,heading,bottom}=d;heading("Softmax：评分如何成为三个概率");
    const z=[x,1,0],m=Math.max(...z),e=z.map(v=>Math.exp(v-m)),sum=e.reduce((s,v)=>s+v,0),p=softmax(z);
    function signed(v){return 260-v*25;}
    const labels=["类别 1","类别 2","类别 3"],colors=[C.blue,C.teal,C.gold];
    for(let i=0;i<3;i++){
      const cx=200+i*280;
      txt(labels[i],cx,105,26,colors[i],"center",700);
      if(q<2){const a=z[i]-m*reveal(q,1),y=signed(a);line(cx-92,260,cx+92,260,C.grid,2);rect(cx-49,Math.min(y,260),98,Math.max(2,Math.abs(y-260)),colors[i],null,5);txt(f(a),cx,a>=0?y-19:y+18,26,colors[i],"center");}
      else {const target=q<3?e[i]:lerp(e[i],p[i],reveal(q,3)),h=210*target*reveal(q,2);line(cx-92,386,cx+92,386,C.grid,2);rect(cx-49,386-h,98,h,colors[i],null,6);txt(f(target),cx,365-h,29,colors[i],"center",750);}
      if(q>=4&&i===0){rect(cx-96,410,192,29,"#f6e6d7");txt("真实类别",cx,424,19,C.red,"center");}
    }
    bottom(q<1?"z = ["+z.map(f).join(", ")+"]":q<2?"z′ = z − max(z)":q<3?"S = Σ exp(z′) = "+f(sum):q<4?"Σ p = "+f(p.reduce((s,v)=>s+v,0)):"L = −ln p₁ = "+f(-Math.log(p[0])),C.teal);
  }
  const samples=[[.95,1],[.82,0],[.73,1],[.61,1],[.55,0],[.45,1],[.27,0],[.12,0]];
  function metricsScene(d,q,t){
    const {txt,line,dot,rect,heading,bottom}=d;heading("样本怎样进入混淆矩阵");
    const tau=q<3?.5:q<3.5?lerp(.5,.8,ease((q-3)*2)):lerp(.8,t,ease((q-3.5)*2)),cells=[[500,174],[732,174],[500,311],[732,311]],counts=[0,0,0,0];
    txt("预测正类",616,114,24,C.ink,"center");txt("预测负类",848,114,24,C.ink,"center");
    txt("真实正类",490,208,19,C.muted,"right");txt("真实负类",490,345,19,C.muted,"right");
    cells.forEach(([x,y],i)=>{rect(x,y-42,212,117,i===0||i===3?"#e3f0e6":"#f9e5e2");txt(["TP","FN","FP","TN"][i],x+18,y-23,20,i===0||i===3?C.teal:C.red);});
    line(70,137,70,411,C.grid,2);line(70,411,398,411,C.grid,2);
    line(70+328*tau,129,70+328*tau,411,C.gold,3,1,[7,5]);txt("阈值 "+f(tau),70+328*tau,105,19,C.gold,"center");
    const placed=[0,0,0,0];
    samples.forEach(([p,y],i)=>{
      const old=(y?0:2)+(p>=.5?0:1),dest=(y?0:2)+(p>=tau?0:1);
      const oldN=samples.slice(0,i).filter(([a,b])=>(b?0:2)+(a>=.5?0:1)===old).length;
      const n=placed[dest]++,target=cells[dest],prior=cells[old],a=reveal(q,1+i*.075),b=q>=3?reveal(q,3):0;
      const ox=70+328*p,oy=150+i*31,dx=target[0]+50+(n%4)*40,dy=target[1]+8+Math.floor(n/4)*29,px=prior[0]+50+(oldN%4)*40,py=prior[1]+8+Math.floor(oldN/4)*29;
      dot(lerp(ox,lerp(px,dx,b),a),lerp(oy,lerp(py,dy,b),a),11,y?C.green:C.blue);
      if(a>.98)counts[dest]++;
      if(q<1)txt(f(p),ox+15,oy,17,C.muted);
    });
    cells.forEach(([x,y],i)=>txt(counts[i],x+188,y-23,20,C.ink,"right"));
    const [tp,fn,fp,tn]=counts,pr=tp+fp?f(tp/(tp+fp)):"未定义",rec=tp+fn?f(tp/(tp+fn)):"未定义";
    bottom(q<1?"真实正类 4 个　　真实负类 4 个":q<4?"TP "+tp+"　FP "+fp+"　FN "+fn+"　TN "+tn:"精确率 = "+pr+"　　召回率 = "+rec,C.teal);
  }
  function learningcurve(d,q,n){
    const {txt,line,axis,heading,bottom}=d;heading("观察训练误差与验证误差");
    const a=axis(94,116,790,265,10,200,0,4.5,"训练样本数","模拟误差");
    const train=x=>2-12/x,valid=x=>2+24/x;
    a.curve(train,C.teal,reveal(q,0));a.curve(valid,C.gold,reveal(q,.4));
    txt("训练误差",690,125,22,C.teal);txt("验证误差",690,155,22,C.gold);
    const current=q<1?10:q<2?lerp(10,200,travel(q,1)):lerp(200,n,travel(q,2)),tr=train(current),va=valid(current);
    if(q>=1){line(a.px(current),a.py(tr),a.px(current),a.py(va),C.red,3,1,[7,5]);a.point(current,tr,C.teal);a.point(current,va,C.gold);}
    bottom(q<1?"教学模拟（非实测数据）":"n = "+f(current)+"　　误差差距 = "+f(va-tr),C.teal);
  }
  function erroranalysis(d,q,n){
    const {txt,dot,rect,heading,bottom}=d;heading("修复错例，准确率最多能提高多少？");
    const fixed=q<2?0:Math.min(n,Math.floor(n*reveal(q,2)+.00001));
    for(let i=0;i<100;i++){const x=72+i%10*32,y=111+Math.floor(i/10)*32,bad=i>=80,marked=bad&&i<80+n,correct=!bad||i<80+fixed;if(q>=1&&marked)dot(x,y,14,C.gold,fade(q,1));dot(x,y,10,correct?C.green:C.red);}
    txt("100 个验证样本",216,429,22,C.muted,"center");
    txt("原准确率",650,127,25,C.muted,"center");txt("80%",650,180,57,C.ink,"center",750);
    rect(477,252,346,27,C.grid);rect(477,252,346*.8,27,C.muted);
    if(q>=2){rect(477+346*.8,252,346*fixed/100,27,C.green);txt("新准确率",650,320,25,C.teal,"center");txt((80+fixed)+"%",650,376,57,C.teal,"center",750);}
    bottom(q<2?"正确 80 个　　错误 20 个":"修复 "+fixed+" 个　　提升 "+fixed+" 个百分点",C.teal);
  }
  function tree(d,q,x){
    const {txt,rect,dot,line,arrow,node,heading,bottom}=d;heading("跟随一条样本走到叶节点");
    const left=x<=40,target=left?244:716,progress=travel(q,1);
    node(480,153,"温度 ≤ 40℃？",f(x)+"℃",C.blue);
    line(480,202,244,303,C.grid,4);line(480,202,716,303,C.grid,4);
    txt("是",335,247,24,C.muted,"center");txt("否",625,247,24,C.muted,"center");
    node(244,355,"左叶正类比例","0.25",C.blue);node(716,355,"右叶正类比例","0.75",C.red);
    if(q>=1){arrow(480,202,target,303,C.teal,progress,5);dot(lerp(480,target,progress),lerp(202,303,progress),12,C.gold);}
    if(q>=2)rect(target-96,402,192,32,left?"#dcece5":"#f7e4df");if(q>=2)txt(left?"不报警":"报警",target,418,21,left?C.teal:C.red,"center",750,fade(q,2));
    bottom(q<1?"样本温度 "+f(x)+"℃":q<2?(left?"满足条件，走左边":"不满足条件，走右边"):"预测概率 "+(left?"0.25":"0.75")+"　→　"+(left?"不报警":"报警"),left?C.teal:C.red);
  }
  function giniScene(d,q,a){
    const {txt,line,rect,dot,heading,bottom}=d;heading("样本分得越纯，不纯度越低");
    const progress=reveal(q,1),l=gini(a),r=gini(5-a);
    const group=[[],[]];for(let i=0;i<10;i++){const positive=i<5,side=positive?(i<a?0:1):(i-5<5-a?0:1);group[side].push(i);}
    rect(285,95,390,103,"#edf2ec");txt("父节点",480,116,23,C.ink,"center");rect(65,249,390,164,"#eef5ed");rect(505,249,390,164,"#eef5ed");
    txt("左叶",260,273,22,C.ink,"center");txt("右叶",700,273,22,C.ink,"center");
    for(let i=0;i<10;i++){const side=group[0].includes(i)?0:1,idx=group[side].indexOf(i),toX=side?558+idx*66:118+idx*66;dot(lerp(318+i*36,toX,progress),lerp(164,324,progress),14,i<5?C.green:C.blue);}
    if(q>=2){txt("G左 = "+f(l),260,378,28,C.teal,"center",700,fade(q,2));txt("G右 = "+f(r),700,378,28,C.teal,"center",700,fade(q,2));}
    bottom(q<1?"G父 = 1 − 0.5² − 0.5² = 0.5":q<2?"两个子节点各有 5 个样本":q<3?"G分裂 = 0.5G左 + 0.5G右 = "+f((l+r)/2):"ΔG = 0.5 − "+f((l+r)/2)+" = "+f(.5-(l+r)/2),C.teal);
  }
  function forest(d,q,n){
    const {txt,line,rect,dot,heading,bottom}=d;heading("五棵树分别判断，共同投票");
    for(let i=0;i<5;i++){
      const cx=120+i*180,col=i<n?C.green:C.blue;
      line(cx,128,cx-36,184,col,4);line(cx,128,cx+36,184,col,4);dot(cx,128,13,col);dot(cx-36,184,10,col);dot(cx+36,184,10,col);
      txt("树 "+(i+1),cx,101,21,C.muted,"center");
      const p=reveal(q,1+i*.12),idx=i<n?i:i-n,dx=(i<n?124:554)+idx*70;
      if(p<=.4)dot(lerp(cx,dx,p),lerp(215,350,p),15,col);
    }
    rect(65,277,398,132,"#e5eedf",C.green);rect(497,277,398,132,"#e4edf5",C.blue);
    txt("正类票",264,302,25,C.green,"center");txt("负类票",696,302,25,C.blue,"center");
    // 投票点绘制在投票箱内，避免被箱体覆盖。
    let yes=0,no=0;for(let i=0;i<5;i++){const p=reveal(q,1+i*.12),idx=i<n?i:i-n,dx=(i<n?124:554)+idx*70;if(p>.4)dot(lerp(120+i*180,dx,p),lerp(215,350,p),15,i<n?C.green:C.blue);if(p>.99)i<n?yes++:no++;}
    if(q>=2){txt(yes+" 票",264,388,24,C.green,"center");txt(no+" 票",696,388,24,C.blue,"center");}
    bottom(q<2?"相同样本 → 五棵不同的树":q<3?"正类票比例 = "+n+" / 5 = "+f(n/5):"多数投票："+(n>=3?"正类":"负类"),n>=3?C.green:C.blue);
  }
  function boost(d,q,e){
    const {txt,line,arrow,rect,dot,heading,bottom}=d;heading("梯度提升：让新树纠正旧模型的误差");
    const eta=q<3?0:e*travel(q,3),pred=10+4*eta,P=x=>90+x/15*790;
    for(let i=0;i<=15;i+=3){line(P(i),185,P(i),197,C.muted,2);txt(i,P(i),215,20,C.muted,"center");}
    line(P(0),191,P(15),191,C.grid,4);dot(P(14),191,13,C.blue);txt("真实值 14",P(14),153,25,C.blue,"center");dot(P(pred),191,12,C.gold);txt("预测 "+f(pred),P(pred),240,25,C.gold,"center");
    if(q>=1){line(P(pred),285,P(14),285,C.red,4,reveal(q,1));line(P(pred),274,P(pred),296,C.red,3);line(P(14),274,P(14),296,C.red,3);txt("剩余误差 "+f(14-pred),480,315,26,C.red,"center");}
    if(q>=2){txt("新树拟合残差：4",270,382,27,C.teal,"center");arrow(425,382,550,382,C.teal,reveal(q,2));txt("修正量 "+f(4*e),733,382,29,C.teal,"center");}
    bottom(q<1?"F₀ = 10，y = 14":q<2?"r = y − F₀ = 4":q<3?"ηh₁ = "+f(e)+" × 4 = "+f(4*e):"F₁ = 10 + "+f(4*eta)+" = "+f(pred),C.teal);
  }
  const scenes={sigmoid:sigmoidScene,boundary,bce,regularization,forward,matrix,softmax:softmaxScene,backprop,metrics:metricsScene,learningcurve,erroranalysis,tree,gini:giniScene,forest,boost};
  function drawFrame(ctx,id,time,value){const state=frameState(id,time);ctx.fillStyle=C.paper;ctx.fillRect(0,0,W,H);scenes[id](painter(ctx),state.q,value);return state;}
  // 独立播放控制：变更参数、拖动进度、离开页面都会停止当前旁白。
  function mount(container,id,scenario,{el,button}){
    if(!scenario||!scenes[id])return ()=>{};
    let value=scenario.param[4],time=0,playing=false,speed=1,raf=0,last=0,disposed=false,spoken=-1,voiceEnabled=true,utterance=null;
    let duration=timeline(id).at(-1).end;
    const speech=root.speechSynthesis,canSpeak=Boolean(speech&&root.SpeechSynthesisUtterance);
    const shell=el("section","film-shell"),head=el("div","film-head");
    const title=el("h2","",scenario.title),topic=el("span","film-topic",scenario.topic);
    head.append(title,topic);
    const stage=el("div","film-stage"),canvas=el("canvas","film-canvas");
    canvas.width=W;canvas.height=H;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",scenario.title+"动画");
    const ctx=canvas.getContext("2d");
    if(!ctx){stage.append(el("p","","当前浏览器无法绘制动画。"));shell.append(head,stage);container.append(shell);return ()=>{};}
    const overlay=button("▶  播放讲解",()=>start(),"film-start");stage.append(canvas,overlay);
    const subtitle=el("div","film-subtitle");subtitle.setAttribute("aria-live","off");
    const caption=el("p","film-caption");subtitle.append(caption);
    const control=el("div","film-controls"),scrub=el("input","film-scrubber");
    scrub.type="range";scrub.min="0";scrub.max=String(duration);scrub.step=".05";scrub.value="0";scrub.setAttribute("aria-label","讲解播放进度");
    const toolbar=el("div","film-toolbar"),play=button("▶ 播放",toggle,"film-play"),replay=button("↻ 重播",()=>{seek(0);start();},"film-tool"),clock=el("span","film-clock");
    const speedControl=el("select","film-speed");speedControl.setAttribute("aria-label","播放速度");
    for(const s of [.75,1,1.25,1.5,2]){const o=el("option","",s+"×");o.value=s;speedControl.append(o);}speedControl.value="1";
    const voice=button(canSpeak?"旁白：开":"仅字幕",()=>{if(!canSpeak)return;voiceEnabled=!voiceEnabled;stopVoice();if(playing&&voiceEnabled)speak(frameState(id,time));update();},"film-tool");
    voice.disabled=!canSpeak;voice.setAttribute("aria-label","切换中文旁白");
    const full=button("⛶ 全屏",async()=>{try{if(document.fullscreenElement===shell)await document.exitFullscreen();else if(shell.requestFullscreen)await shell.requestFullscreen();else shell.classList.toggle("film-expanded");}catch{shell.classList.toggle("film-expanded");}},"film-tool");
    full.setAttribute("aria-label","全屏播放");toolbar.append(play,replay,clock,el("div","film-spacer"),speedControl,voice,full);
    control.append(scrub,toolbar);
    const explore=el("details","film-explore"),summary=el("summary","","动手探索 · 修改参数"),param=el("div","film-parameter");
    const label=el("label","",scenario.param[0]),reading=el("output","film-value",f(value)),range=el("input","film-range");range.type="range";range.min=scenario.param[1];range.max=scenario.param[2];range.step=scenario.param[3];range.value=value;range.setAttribute("aria-label",scenario.param[0]);
    const reset=button("恢复参数",()=>{pause();value=scenario.param[4];range.value=value;reading.textContent=f(value);paint();},"film-tool");param.append(label,reading,range,reset);explore.append(summary,param);
    shell.append(head,stage,subtitle,control,explore);container.append(shell);
    function fmtTime(s){const i=Math.floor(s);return Math.floor(i/60)+":"+String(i%60).padStart(2,"0");}
    function paint(){if(disposed)return;const dpr=Math.min(2.5,root.devicePixelRatio||1),width=Math.min(1920,Math.max(1,Math.min(stage.clientWidth,stage.clientHeight*W/H))),height=width*H/W;
      const pw=Math.round(width*dpr),ph=Math.round(height*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      const frame=drawFrame(ctx,id,time,value);if(caption.textContent!==frame.cue.caption)caption.textContent=frame.cue.caption;
      caption.setAttribute("data-cue",String(frame.i));canvas.setAttribute("aria-label",scenario.title+"："+frame.cue.caption);scrub.value=String(time);scrub.style.setProperty("--film-progress",100*time/duration+"%");clock.textContent=fmtTime(time)+" / "+fmtTime(duration);shell.dataset.elapsed=time.toFixed(2);return frame;}
    function stopVoice(){if(utterance&&speech){try{speech.cancel();}catch{}utterance=null;}spoken=-1;}
    function speak(frame){if(!canSpeak||!voiceEnabled||!playing||spoken===frame.i)return;stopVoice();spoken=frame.i;
      // 浏览器中文语音各有差异；始终保留同步字幕，不依赖远程媒体文件。
      try{const u=new root.SpeechSynthesisUtterance(frame.cue.caption);u.lang="zh-CN";u.rate=Math.min(2,Math.max(.5,speed*1.02));const choices=speech.getVoices();const zh=choices.find(v=>/^zh[-_]CN$/i.test(v.lang))||choices.find(v=>/^zh/i.test(v.lang));if(zh)u.voice=zh;utterance=u;u.onend=()=>{if(utterance===u)utterance=null;};u.onerror=()=>{if(utterance===u)utterance=null;};speech.speak(u);}catch{utterance=null;}
    }
    function update(){play.textContent=playing?"Ⅱ 暂停":time>=duration?"▶ 重播":"▶ 播放";overlay.hidden=playing||time>0;voice.textContent=canSpeak?(voiceEnabled?"旁白：开":"旁白：关"):"仅字幕";voice.setAttribute("aria-pressed",String(canSpeak&&voiceEnabled));shell.dataset.playing=String(playing);}
    function tick(now){if(disposed||!playing)return;const dt=last?Math.min((now-last)/1000,.2):0;last=now;time=Math.min(duration,time+dt*speed);const st=paint();
      if(time>=duration){pause();return;}speak(st);raf=root.requestAnimationFrame(tick);}
    function start(){if(disposed||playing)return;if(time>=duration)time=0;playing=true;last=0;update();if(shell.getBoundingClientRect().top<65||control.getBoundingClientRect().bottom>root.innerHeight)shell.scrollIntoView({block:"start",behavior:"instant"});const frame=paint();speak(frame);raf=root.requestAnimationFrame(tick);}
    function pause(){playing=false;root.cancelAnimationFrame(raf);raf=0;last=0;stopVoice();update();}
    function toggle(){playing?pause():start();}
    function seek(t){time=clamp(t,0,duration);last=0;stopVoice();const st=paint();if(playing)speak(st);update();}
    scrub.addEventListener("input",()=>seek(Number(scrub.value)));
    speedControl.addEventListener("change",()=>{speed=Number(speedControl.value);stopVoice();if(playing)speak(frameState(id,time));});
    range.addEventListener("input",()=>{pause();value=Number(range.value);reading.textContent=f(value);paint();});
    shell.addEventListener("keydown",e=>{if(e.target!==shell&&e.target!==canvas)return;if(e.code==="Space"){e.preventDefault();toggle();}else if(e.code==="ArrowLeft"||e.code==="ArrowRight"){e.preventDefault();seek(time+(e.code==="ArrowLeft"?-5:5));}});
    stage.addEventListener("click",e=>{if(e.target===canvas)toggle();});
    shell.tabIndex=0;canvas.tabIndex=0;
    const resize=()=>paint(),visibility=()=>{if(document.hidden&&playing)pause();};
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
    if(observer)observer.observe(stage);else root.addEventListener("resize",resize);
    document.addEventListener("visibilitychange",visibility);paint();update();
    return ()=>{pause();disposed=true;observer?.disconnect();root.removeEventListener("resize",resize);document.removeEventListener("visibilitychange",visibility);if(document.fullscreenElement===shell)document.exitFullscreen().catch(()=>{});};
  }
  const api={scripts,timeline,frameState,drawFrame,backMath,mount};
  if(typeof module!=="undefined")module.exports=api;else root.LessonFilm=api;
})(typeof window==="undefined"?globalThis:window);
