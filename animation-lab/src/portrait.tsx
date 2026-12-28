import {Circle, Latex, Line, Node, Rect, Txt, type View2D} from '@motion-canvas/2d';
import {createSignal, tween, linear} from '@motion-canvas/core';
import {beats, DURATION, evaluate, first, second, initial, fmt} from './model';

const C={paper:'#fbf9f1',ink:'#1e3544',muted:'#677d80',blue:'#356ca7',teal:'#147c69',red:'#ba5141',amber:'#a86b24',line:'#d6dfd9'};
const font='Noto Sans CJK SC, Microsoft YaHei, PingFang SC, sans-serif';
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(v:number)=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
// 手机使用独立的纵向计算图，不把桌面横屏文字整体缩小。
export function* portrait(view:View2D){
 const t=createSignal(0), r=(a:number,b=a+.9)=>ease((t()-a)/(b-a)), show=(a:number,b=999)=>r(a)*(1-r(b-.6,b));
 const w=()=>mix(1,first.w1,r(77,82))+(second.w1-first.w1)*r(101,106), s=()=>evaluate(w(),w());
 const cue=()=>{const i=beats.findIndex(b=>t()<b[1]);return i<0?beats.length-1:i;};
 const title=()=>['模型为什么会猜错？','算一次预测','误差与损失','从损失往回求导','第二个权重的梯度','第一个权重的梯度','同时更新权重','重新计算预测','再迭代一次','前向、反向、更新'][cue()];
 const text=(x:number,y:number,value:string|(()=>string),color=C.ink,size=30,opacity:()=>number=()=>1)=><Txt position={[x,y]} text={value} fontFamily={font} fontSize={size} fontWeight={650} fill={color} opacity={opacity}/>;
 const formula=(x:number,y:number,tex:string,color=C.ink,size=52,opacity:()=>number=()=>1)=><Latex position={[x,y]} tex={tex} height={size} fill={color} opacity={opacity}/>;
 const centers=[[-188,-292],[188,-292],[188,-83],[-188,-83]];
 const names=['输入 x','隐藏层 h','预测 ŷ','损失 L'];
 const colors=[C.blue,C.teal,C.teal,C.red];
 const values=[()=> '2',()=>t()<13?'?':fmt(s().h),()=>t()<17?'?':fmt(s().pred),()=>t()<24?'?':fmt(s().loss)];
 const edges=[[[-121,-292],[121,-292]],[[188,-225],[188,-150]],[[121,-83],[-121,-83]]] as [number,number][][];
 const edge=(i:number,a:number,b:number,rev=false)=>{
  const p=edges[i], delta=i===1?[24,0]:[0,24];
  const points=rev?[p[1],p[0]].map(([x,y])=>[x+delta[0],y+delta[1]] as [number,number]):p;
  return <><Line points={points} stroke={rev?C.red:C.teal} lineWidth={6} end={()=>r(a,b)} endArrow arrowSize={13} opacity={()=>rev?show(a,77):t()>=32&&t()<77?.25:1}/><Circle size={19} fill={rev?C.red:C.teal} stroke={C.paper} lineWidth={3} x={()=>mix(points[0][0],points[1][0],r(a,b))} y={()=>mix(points[0][1],points[1][1],r(a,b))} opacity={()=>show(a,b)}/></>;
 };
 view.add(<>
  <Rect width={720} height={1000} fill={C.paper}/>
  {text(0,-462,'第 4 章 / 反向传播',C.muted,25)}
  {text(0,-411,title,C.ink,41)}
  <Line points={[[-330,-374],[330,-374]]} stroke={C.line} lineWidth={2}/>
  {edge(0,10,13)}{edge(1,14,17)}{edge(2,18,23)}
  {edge(2,33,40,true)}{edge(1,44,51,true)}{edge(0,58,64,true)}
  {centers.map(([x,y],i)=><Node position={[x,y]} opacity={()=>i===0?1:r([0,4,5,18][i])}>
   <Circle size={132} fill="#ffffff" stroke={colors[i]} lineWidth={4}/>
   {text(0,-7,values[i],colors[i],45)}{text(0,31,names[i],C.ink,25)}
  </Node>)}
  {text(0,-333,()=> 'w₁='+fmt(w()),C.teal,29,()=>r(9,12))}
  {text(96,-187,()=> 'w₂='+fmt(w()),C.teal,29,()=>r(13,16))}
  {text(0,-121,'真实 y=6',C.blue,27,()=>r(17,20))}
  {text(0,4,'梯度沿计算图回传',C.red,28,()=>show(33,77))}
  <Line points={[[-330,31],[330,31]]} stroke={C.line} lineWidth={2}/>
  <Node opacity={()=>show(1,32)+show(83,108)}>
   {text(0,84,()=>t()<32?'比较预测与真实目标':'损失持续下降',C.ink,34)}
   <Line points={[[-281,223],[281,223]]} stroke={C.line} lineWidth={4}/>
   {Array.from({length:7},(_,i)=><Node position={[-281+i*93.67,223]}><Line points={[[0,-8],[0,8]]} stroke={C.muted} lineWidth={2}/>{text(0,29,String(i),C.muted,26)}</Node>)}
   <Circle position={[281,223]} size={33} fill={C.blue}/>
   {text(255,173,'真实 6',C.blue,30)}
   <Line points={()=>[[-281+s().pred*93.67,223],[281,223]]} stroke={C.red} lineWidth={6} opacity={()=>r(21,24)}/>
   <Circle x={()=>-281+s().pred*93.67} y={223} size={33} fill={C.teal} stroke={C.paper} lineWidth={3} opacity={()=>r(17,20)}/>
   {text(0,307,()=> '预测 '+fmt(s().pred)+'　误差 '+fmt(s().error),C.teal,34,()=>r(22,26))}
   {formula(0,400,'L=\\tfrac12(\\hat y-y)^2',C.ink,60,()=>show(23,32))}
   {text(0,400,()=> '损失 8 → '+fmt(s().loss),C.teal,42,()=>show(83,108))}
  </Node>
  <Node opacity={()=>show(32,43)}>
   {text(0,104,'损失对预测的导数',C.ink,34)}
   {formula(0,195,'L=\\frac12(\\hat y-y)^2',C.muted,60,()=>r(32,34))}
   {formula(0,295,'\\frac{\\partial L}{\\partial\\hat y}=\\hat y-y',C.ink,92,()=>r(34,37))}
   {formula(0,420,'=2-6=-4',C.red,61,()=>r(38,41))}
  </Node>
  <Node opacity={()=>show(43,56)}>
   {text(0,89,'把两段局部导数相乘',C.ink,34)}
   <Node y={()=>mix(-83,187,r(44,48))} opacity={()=>r(44,46)}>{formula(-158,0,'\\frac{\\partial L}{\\partial\\hat y}=-4',C.red,85)}</Node>
   <Node y={()=>mix(-83,187,r(46,50))} opacity={()=>r(46,48)}>{formula(158,0,'\\frac{\\partial\\hat y}{\\partial w_2}=2',C.teal,85)}</Node>
   {text(0,187,'×',C.ink,40,()=>r(48,51))}
   {formula(0,371,'\\frac{\\partial L}{\\partial w_2}=-8',C.red,92,()=>r(51,54))}
  </Node>
  <Node opacity={()=>show(56,70)}>
   {text(0,88,'四段局部导数',C.ink,34)}
   {[
    {x:-155,y:185,tex:'\\frac{\\partial L}{\\partial\\hat y}=-4',color:C.red,a:56},
    {x:155,y:185,tex:'\\frac{\\partial\\hat y}{\\partial h}=1',color:C.blue,a:58},
    {x:-155,y:304,tex:'\\frac{\\partial h}{\\partial z}=1',color:C.teal,a:60},
    {x:155,y:304,tex:'\\frac{\\partial z}{\\partial w_1}=2',color:C.amber,a:62}
   ].map(({x,y,tex,color,a})=><Node y={()=>mix(0,y,r(a,a+2))} opacity={()=>r(a,a+1)}>{formula(x,0,tex,color,77)}</Node>)}
   {text(0,185,'×',C.ink,36,()=>r(59,60))}{text(0,246,'×',C.ink,32,()=>r(61,62))}{text(0,304,'×',C.ink,36,()=>r(63,64))}
   {formula(0,423,'\\frac{\\partial L}{\\partial w_1}=-8',C.red,82,()=>r(65,68))}
  </Node>
  <Node opacity={()=>show(70,83)}>
   {text(0,92,'学习率 α = 0.05',C.ink,34)}
   {formula(0,185,"w'_1=1-0.05(-8)",C.blue,50,()=>r(71,73))}
   {formula(0,275,"w'_2=1-0.05(-8)",C.teal,50,()=>r(72,74))}
   {formula(0,395,"w'_1=w'_2=1.4",C.teal,61,()=>r(76,79))}
  </Node>
  <Node opacity={()=>show(108,120)}>
   {text(0,105,'前向：计算预测与损失',C.blue,34,()=>r(108,109))}
   {text(0,168,'↓',C.muted,32,()=>r(109,110))}
   {text(0,230,'反向：计算每个梯度',C.red,34,()=>r(110,111))}
   {text(0,294,'↓',C.muted,32,()=>r(111,112))}
   {text(0,355,'更新：同时改变参数',C.teal,34,()=>r(112,113))}
   {text(0,432,'反向传播 ≠ 参数更新',C.red,30,()=>r(113,114))}
  </Node>
  <Line points={[[-330,480],[330,480]]} stroke={C.line} lineWidth={2}/>
  <Line points={[[-330,480],[330,480]]} stroke={C.teal} lineWidth={4} end={()=>t()/DURATION}/>
 </>);
 yield* tween(DURATION,p=>t(p*DURATION),linear);
}
