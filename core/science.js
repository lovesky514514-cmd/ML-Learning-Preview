(function(root){
  "use strict";
  function predict(x,w,b){return w*x+b;}
  function cost(points,w,b){
    if(!points.length)throw new RangeError("训练数据为空");
    return points.reduce((s,[x,y])=>s+(predict(x,w,b)-y)**2,0)/(2*points.length);
  }
  function gradient(points,w,b){
    if(!points.length)throw new RangeError("训练数据为空");
    let dw=0,db=0;
    // 两个梯度使用同一旧参数和残差。
    points.forEach(([x,y])=>{const error=predict(x,w,b)-y;dw+=error*x;db+=error;});
    return [dw/points.length,db/points.length];
  }
  function step(points,w,b,rate){
    if(!Number.isFinite(rate)||rate<0)throw new RangeError("学习率必须非负且有限");
    const [dw,db]=gradient(points,w,b);
    const next=[w-rate*dw,b-rate*db];
    return {w:next[0],b:next[1],cost:cost(points,...next),dw,db};
  }
  function mae(points,w,b){return points.reduce((s,[x,y])=>s+Math.abs(predict(x,w,b)-y),0)/points.length;}
  function standardize(values){
    if(!values.length)throw new RangeError("数据为空");
    const mean=values.reduce((a,b)=>a+b,0)/values.length;
    const variance=values.reduce((s,v)=>s+(v-mean)**2,0)/values.length;
    const scale=Math.sqrt(variance)||1;
    return {mean,scale,values:values.map(v=>(v-mean)/scale)};
  }
  function mark(q,value){
    if(q.type==="n")return String(value).trim()!==""&&Number.isFinite(Number(value))&&Math.abs(Number(value)-q.answer)<=1e-8*Math.max(1,Math.abs(q.answer));
    if(q.type==="f")return q.answer.some(a=>String(value).trim().toLowerCase()===a.trim().toLowerCase());
    if(q.type==="m")return Array.isArray(value)&&JSON.stringify([...new Set(value)].sort((a,b)=>a-b))===JSON.stringify(q.answer);
    if(q.type==="o"||q.type==="p")return JSON.stringify(value)===JSON.stringify(q.answer);
    return value===q.answer;
  }
  const api={predict,cost,gradient,step,mae,standardize,mark};
  if(typeof module!=="undefined")module.exports=api;else root.Science=api;
})(typeof window==="undefined"?globalThis:window);
