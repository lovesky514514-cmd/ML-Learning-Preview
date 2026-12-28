import {test} from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),Film=require("../core/lesson-film.js"),Labs=require("../core/lab-lessons.js");

// 检查所有绘图命令数值有效，并比较同一讲解区间里的不同帧。
function drawing(){const commands=[];const methods=["save","restore","beginPath","fill","stroke","setLineDash","moveTo","lineTo","arc","roundRect","fillRect","fillText"];
  const ctx=Object.fromEntries(methods.map(k=>[k,(...args)=>{for(const v of args)if(typeof v==="number")assert(Number.isFinite(v),k+" "+v);commands.push([k,...args]);}]));
  return {ctx,commands};}
test("15 个连续讲解时间轴完整、可拖动至任意时刻",()=>{
  assert.deepEqual(Object.keys(Film.scripts).sort(),Object.keys(Labs.scenarios).sort());
  for(const id of Object.keys(Film.scripts)){
    const cues=Film.timeline(id),duration=cues.at(-1).end;
    assert(duration>22);assert.equal(cues[0].start,0);assert.equal(Film.frameState(id,duration).i,cues.length-1);
    for(const [i,c] of cues.entries()){assert(c.end>c.start);if(i)assert.equal(c.start,cues[i-1].end);assert.equal(Film.frameState(id,(c.start+c.end)/2).i,i);}
    assert.equal(Film.frameState(id,-10).time,0);assert.equal(Film.frameState(id,duration+10).time,duration);
  }
});
test("全部场景在参数边界和中间帧均能绘制，且确实发生帧内运动",()=>{
  for(const [id,s] of Object.entries(Labs.scenarios)){
    let changed=0;
    for(const value of [s.param[1],s.param[4],s.param[2]])for(const c of Film.timeline(id)){
      let prev="";
      for(const progress of [0,.18,.36,.54,.72,.9,.999]){
        const D=drawing();Film.drawFrame(D.ctx,id,c.start+(c.end-c.start)*progress,value);
        assert(D.commands.length>20,id);const frame=JSON.stringify(D.commands);
        assert(!/NaN|Infinity/.test(frame),id);if(prev&&frame!==prev)changed++;prev=frame;
      }
    }
    assert(changed>6,id+" 需要连续动画");
  }
});
test("反向传播两次更新与中心有限差分一致，损失单调不增",()=>{
  const initial=Film.backMath(1);assert.equal(initial.y,2);assert.equal(initial.r,-3);assert.equal(initial.g,-6);assert.equal(initial.L,4.5);
  assert(Math.abs(initial.next-1.6)<1e-12);const next=Film.backMath(initial.next);assert(Math.abs(next.L-1.62)<1e-12);assert(Math.abs(next.next-1.96)<1e-12);
  for(let w=-2;w<=4;w+=.25){
    const b=Film.backMath(w),h=1e-5,g=(Film.backMath(w+h).L-Film.backMath(w-h).L)/(2*h);
    assert(Math.abs(g-b.g)<1e-8);assert(Film.backMath(b.next).L<=b.L+1e-12);
  }
});
