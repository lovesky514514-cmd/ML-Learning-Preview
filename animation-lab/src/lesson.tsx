import {makeScene2D, Line, Circle, Rect, Node, Txt, Latex} from '@motion-canvas/2d';
import {createSignal, tween, linear} from '@motion-canvas/core';
import {evaluate, initial, first, second, fmt, beats, DURATION} from './model';
import {portrait} from './portrait';

// 使用 Motion Canvas 的信号树：同一节点保持身份，数值和位置随时间连续更新。
const C={paper:'#fbf9f1',ink:'#1e3544',muted:'#677d80',line:'#d6dfd9',white:'#ffffff',teal:'#147c69',tealBg:'#e6f0e8',blue:'#356ca7',blueBg:'#e7edf5',amber:'#a86b24',amberBg:'#f7e7ca',red:'#ba5141',redBg:'#fae6de'};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(v:number)=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const font='Noto Sans CJK SC, Microsoft YaHei, PingFang SC, sans-serif';
export default makeScene2D(function* (view) {
 if(view.width()<1000){yield* portrait(view);return;}
 const clock=createSignal(0);
 const reveal=(a:number,b=a+1.05)=>ease((clock()-a)/(b-a));
 const show=(a:number,b=999)=>reveal(a)* (1-reveal(b-.7,b));
 const w=()=>mix(initial.w1,first.w1,reveal(77,82))+(second.w1-first.w1)*reveal(101,106);
 const s=()=>evaluate(w(),w());
 const phase=()=>{const i=beats.findIndex(b=>clock()<b[1]);return i<0?beats.length-1:i;};
 const title=()=>["模型为什么会猜错？","沿着网络，算一次预测","把误差变成损失","从损失开始，沿计算图往回走","第二个权重：乘两段导数","第一个权重：再穿过两道运算","梯度算完了，现在才更新权重","用更新后的权重重新预测","再迭代一次","前向 → 反向 → 更新"][Math.max(0,phase())]??"前向 → 反向 → 更新";
 const py=-116;
 const Xs=[-506,-177,150,480], R=67;
 const networkY=()=>mix(-62,py,reveal(9,16)); 
 const predX=(v:number)=>-405+v*113;
 const term=(x:number,y:number,tex:string,color:string,opacity:()=>number,height=42)=><Latex position={[x,y]} height={height} tex={tex} fill={color} opacity={opacity}/>;
 const label=(x:number,y:number,content:string|(()=>string),color=C.ink,size=25,alpha:()=>number=()=>1,weight=600)=><Txt position={[x,y]} text={content} fontFamily={font} fontSize={size} fontWeight={weight} fill={color} opacity={alpha}/>;
 const node=(i:number,name:string,value:()=>string,kind:string,alpha:()=>number,sub:string,subAlpha:()=>number)=><Node x={Xs[i]} y={networkY} opacity={alpha}>
  <Circle size={R*2+18} stroke={kind} lineWidth={2} opacity={.21} fill={C.white}/>
  <Circle size={R*2} stroke={kind} lineWidth={4} fill={C.white}/>
  <Txt y={-8} text={value} fontFamily={font} fontSize={41} fontWeight={750} fill={kind}/>
  <Txt y={25} text={sub} fontFamily={font} fontSize={19} fill={C.muted} opacity={subAlpha}/>
  <Txt y={-88} text={name} fontFamily={font} fontSize={24} fontWeight={700} fill={C.ink}/>
 </Node>;
 const left=(i:number)=>Xs[i]-R-7, right=(i:number)=>Xs[i]+R+7;
 const edge=(i:number,a:number,b:number)=><Line points={()=>[[right(i),networkY()],[left(i+1),networkY()]]} stroke={C.teal} lineWidth={5} end={()=>reveal(a,b)} endArrow arrowSize={14} opacity={()=>clock()>=32&&clock()<77?.24:1}/>;
 const reverse=(i:number,a:number,b:number)=><Line points={()=>[[left(i+1),networkY()+34],[right(i),networkY()+34]]} stroke={C.red} lineWidth={5} end={()=>reveal(a,b)} endArrow arrowSize={14} opacity={()=>show(a,77)}/>;
 const packet=(i:number,a:number,b:number,rev=false)=><Circle size={21} fill={rev?C.red:C.teal} stroke={C.white} lineWidth={3} x={()=>rev?mix(left(i+1),right(i),reveal(a,b)):mix(right(i),left(i+1),reveal(a,b))} y={()=>networkY()+(rev?34:0)} opacity={()=>show(a,b-.08)}/>;
  
 view.add(<Rect width={1280} height={720} fill={C.paper}/>);
 view.add(<>
  <Txt x={-612} y={-332} offsetX={-1} text="第 4 章  /  反向传播" fontFamily={font} fontSize={20} fontWeight={620} fill={C.muted}/>
  <Txt x={-612} y={-277} offsetX={-1} text={title} fontFamily={font} fontSize={42} fontWeight={750} fill={C.ink}/>
  <Line points={[[-610,-238],[610,-238]]} stroke={C.line} lineWidth={2}/>
  {edge(0,10,13)}{edge(1,14,17)}{edge(2,18,23)}
  {node(0,'输入 x',()=>'2',C.blue,()=>1,'样本特征',()=>1)}
  {node(1,'隐藏层 h',()=>clock()<13?'?':fmt(s().h),C.teal,()=>reveal(4,8),'ReLU',()=>reveal(12,15))}
  {node(2,'预测 ŷ',()=>clock()<17?'?':fmt(s().pred),C.teal,()=>reveal(5,9),'模型输出',()=>reveal(14,17))}
  {node(3,'损失 L',()=>clock()<24?'?':fmt(s().loss),C.red,()=>reveal(18,21),'半平方损失',()=>reveal(21,24))}
  {label(-342,-203,()=> 'w₁ = '+fmt(w()),C.teal,23,()=>reveal(9,12))}
  {label(-13,-203,()=> 'w₂ = '+fmt(w()),C.teal,23,()=>reveal(13,16))}
  {label(315,-203,'真实值 y = 6',C.blue,23,()=>reveal(17,20))}
  {label(-178,-30,()=> 'z = '+fmt(s().z),C.muted,20,()=>show(12,32))}
  {packet(0,10,13)}{packet(1,14,17)}{packet(2,18,21)}
  {reverse(2,33,40)}{packet(2,34,39,true)}
  {reverse(1,44,51)}{packet(1,44,50,true)}
  {reverse(0,58,64)}{packet(0,58,64,true)}
  {label(315,-47,'∂L/∂ŷ = −4',C.red,22,()=>show(37,77))}
  {label(-13,-47,'∂ŷ/∂h = 1',C.red,22,()=>show(57,77))}
  {label(-342,-47,'∂z/∂w₁ = 2',C.red,22,()=>show(61,77))}
 </>);
 // 同一条数轴保留真实目标点，误差段随实际预测连续缩短。
 view.add(<Node opacity={()=>show(1,32)+show(83,108)}>
  <Line points={[[-405,161],[499,161]]} stroke={C.line} lineWidth={3} endArrow arrowSize={12}/>
  {Array.from({length:9},(_,i)=><Node x={predX(i)} y={161}>
    <Line points={[[0,-7],[0,7]]} stroke={C.muted} lineWidth={1.6}/>
    <Txt y={29} text={String(i)} fontFamily={font} fill={C.muted} fontSize={19}/>
  </Node>)}
  <Circle position={[predX(6),161]} size={30} fill={C.blue} stroke={C.paper} lineWidth={4}/>
  <Txt position={[predX(6),113]} text="真实 6" fontFamily={font} fontSize={24} fontWeight={700} fill={C.blue}/>
  <Line points={()=>[[predX(s().pred),161],[predX(6),161]]} stroke={C.red} lineWidth={5} end={()=>reveal(22,26)} opacity={()=>reveal(21,24)}/>
  <Circle x={()=>predX(s().pred)} y={161} size={30} fill={C.teal} stroke={C.paper} lineWidth={4} opacity={()=>reveal(17,20)}/>
  <Txt x={()=>predX(s().pred)} y={217} text={()=>'预测 '+fmt(s().pred)} fontFamily={font} fontSize={24} fontWeight={700} fill={C.teal} opacity={()=>reveal(17,20)}/>
  <Txt x={()=>mix(predX(s().pred),predX(6),.5)} y={88} text={()=>'误差 '+fmt(s().error)} fontFamily={font} fontSize={24} fontWeight={700} fill={C.red} opacity={()=>reveal(22,26)}/>
  {term(0,282,'L=\\tfrac12(\\hat y-y)^2',C.ink,()=>show(23,32),48)}
  <Txt y={281} text={()=>'损失 '+fmt(initial.loss)+'  →  '+fmt(s().loss)} fontFamily={font} fontWeight={750} fontSize={42} fill={C.teal} opacity={()=>show(83,108)}/>
 </Node>);
 // LaTeX 由 Motion Canvas 的 Latex 组件真正排版。局部因子依次聚合，使用原始计算值。
 view.add(<>
  <Node opacity={()=>show(32,43)}>
   {label(0,60,'先计算损失对预测的导数',C.ink,27)}
   {term(0,135,'L=\\frac12(\\hat{y}-y)^2',C.muted,()=>reveal(32,34),48)}
   {term(0,214,'\\frac{\\partial L}{\\partial \\hat y}=\\frac12\\cdot2(\\hat y-y)',C.ink,()=>reveal(34,37),63)}
   {term(0,299,'=2-6=-4',C.red,()=>reveal(38,41),46)}
  </Node>
  <Node opacity={()=>show(43,56)}>
   {label(0,57,'预测 = 第二个权重 × 隐藏层输出',C.ink,27)}
   <Node x={()=>mix(315,-193,reveal(44,48))} y={()=>mix(-16,144,reveal(44,48))} opacity={()=>reveal(44,46)}>
    <Rect width={278} height={100} fill={C.redBg} radius={13}/>
    {term(0,-9,'\\frac{\\partial L}{\\partial\\hat y}=-4',C.red,()=>1,49)}
    {label(0,33,'来自损失',C.red,20)}
   </Node>
   <Node x={()=>mix(-13,193,reveal(46,50))} y={()=>mix(-16,144,reveal(46,50))} opacity={()=>reveal(46,48)}>
    <Rect width={278} height={100} fill={C.tealBg} radius={13}/>
    {term(0,-9,'\\frac{\\partial\\hat y}{\\partial w_2}=h=2',C.teal,()=>1,49)}
    {label(0,33,'来自预测',C.teal,20)}
   </Node>
   {label(0,144,'×',C.ink,38,()=>reveal(49,51))}
   {term(0,273,'\\frac{\\partial L}{\\partial w_2}=(-4)\\times2=-8',C.red,()=>reveal(51,54),64)}
  </Node>
  <Node opacity={()=>show(56,70)}>
   {label(0,55,'第一个权重还要穿过输出与激活函数',C.ink,27)}
   {[
    {x:-431,from:315,a:56,tex:'\\frac{\\partial L}{\\partial\\hat y}=-4',cap:'损失',col:C.red,bg:C.redBg},
    {x:-143,from:150,a:58,tex:'\\frac{\\partial\\hat y}{\\partial h}=1',cap:'输出权重',col:C.blue,bg:C.blueBg},
    {x:145,from:-177,a:60,tex:'\\frac{\\partial h}{\\partial z}=1',cap:'ReLU：z > 0',col:C.teal,bg:C.tealBg},
    {x:433,from:-342,a:62,tex:'\\frac{\\partial z}{\\partial w_1}=2',cap:'输入',col:C.amber,bg:C.amberBg},
   ].map(({x,from,a,tex,cap,col,bg})=><Node x={()=>mix(from,x,reveal(a,a+2.3))} y={()=>mix(-13,142,reveal(a,a+2.3))} opacity={()=>reveal(a,a+1)}>
     <Rect width={248} height={108} radius={12} fill={bg}/>
     {term(0,-9,tex,col,()=>1,48)}{label(0,36,cap,col,19)}
   </Node>)}
   {[-287,1,289].map((x,i)=>label(x,142,'×',C.ink,32,()=>reveal(59+i*2,60+i*2)))}
   {term(0,276,'\\frac{\\partial L}{\\partial w_1}=(-4)\\times1\\times1\\times2=-8',C.red,()=>reveal(65,68),62)}
  </Node>
  <Node opacity={()=>show(70,83)}>
   {label(0,56,'同时使用旧权重的梯度，不要边算边改',C.ink,27)}
   <Rect position={[-287,139]} width={476} height={107} fill={C.blueBg} radius={16}/>
   <Rect position={[287,139]} width={476} height={107} fill={C.tealBg} radius={16}/>
   {term(-287,132,"w'_1=1-0.05(-8)",C.blue,()=>reveal(71,73),54)}
   {term(287,132,"w'_2=1-0.05(-8)",C.teal,()=>reveal(72,74),54)}
   {term(0,266,"w'_1=w'_2=1.4",C.teal,()=>reveal(76,79),66)}
  </Node>
  <Node opacity={()=>show(108,120)}>
   {[-377,0,377].map((x,i)=><Node x={x} y={159} opacity={()=>reveal(108+i*1.2,109.3+i*1.2)}>
     <Rect width={318} height={120} radius={18} fill={[C.blueBg,C.redBg,C.tealBg][i]}/>
     {label(0,-19,['前向计算','反向传播','梯度下降'][i],[C.blue,C.red,C.teal][i],31)}
     {label(0,28,['算预测与损失','算所有参数的梯度','同时更新参数'][i],C.ink,20)}
   </Node>)}
   {label(-189,160,'→',C.muted,38,()=>reveal(110,111))}
   {label(189,160,'→',C.muted,38,()=>reveal(111,112))}
   {label(0,284,'反向传播 ≠ 更新参数',C.red,35,()=>reveal(112,114))}
  </Node>
 </>);
 // 更新后的数值沿真实网络连续变化；重新播放和拖动均可复现同一帧。
 view.add(<>
  {packet(0,83,86)}{packet(1,87,90)}{packet(2,91,94)}
  <Line points={[[-610,337],[610,337]]} stroke={C.line} lineWidth={1.5}/>
  <Line points={[[-610,337],[610,337]]} stroke={C.teal} lineWidth={3} end={()=>clock()/DURATION}/>
 </>);
 yield* tween(DURATION, t=>clock(t*DURATION),linear);
});
