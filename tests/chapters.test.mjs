import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url), Curriculum=require("../core/curriculum.js"), Science=require("../core/science.js"), QuizState=require("../core/quiz-state.js"), Labs=require("../core/lab-lessons.js");
const context={window:{}};
vm.runInNewContext(readFileSync(new URL("../catalog.js",import.meta.url),"utf8"),context);
const chapters=context.window.COURSE_CATALOG.courses[0].chapters.filter(ch=>ch.enabled);
const all=chapters.flatMap(ch=>ch.units), fresh=all.filter(u=>Number(u.questions[0].chapter)>=3);
const near=(a,b)=>assert(Math.abs(a-b)<1e-9);
test("前六章开放、题目 ID 唯一、核心题与拓展题互斥",()=>{
  assert.equal(chapters.length,6);assert.equal(all.length,32);
  const qs=all.flatMap(u=>u.questions);assert.equal(qs.length,192);assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);
  for(const u of all){assert(Curriculum.core(u).length>=2&&Curriculum.core(u).length<=3);assert.equal(Curriculum.core(u).length+Curriculum.extra(u).length,u.questions.length);assert(Curriculum.example(u));}
  for(const u of fresh)for(const q of u.questions){assert.equal(q.chapter,u.id.split("-")[1]);assert.equal(q.unit,u.id);assert.equal(q.hints.length,3);assert(q.explanation&&q.source.length>=2);assert(QuizState.valid(q,q.answer));assert(Science.mark(q,q.answer));if(q.type==="n")assert(!Science.mark(q,q.answer+1));if(q.type==="s")assert(!Science.mark(q,(q.answer+1)%q.options.length));}
});
test("所有新增关卡都有具体实验，15 个推导场景在参数边界可计算",()=>{
  assert.equal(Object.keys(Labs.scenarios).length,15);
  for(const u of fresh){const e=Labs.resolve(Labs.associated(u));assert(e,u.id);assert.equal(e.chapter,u.questions[0].chapter);}
  for(const ch of chapters)assert(Labs.forChapter(ch.id).length);
  assert.equal(Labs.forChapter("03")[0].id,"sigmoid");
  for(const e of Labs.entries)assert(all.some(u=>Labs.related(u).includes(e.id)),e.id);
  for(const s of Object.values(Labs.scenarios))for(const v of [s.param[1],s.param[2],s.param[4]]){
    const steps=s.steps(v),plot=s.plot(v);assert(steps.length>=3);
    assert(!JSON.stringify({steps,plot}).includes("NaN"));assert(!JSON.stringify({steps,plot}).includes("Infinity"));
    assert(steps.every(r=>r.length===3&&r.every(x=>typeof x==="string")));
  }
});
test("Sigmoid、Softmax、Gini 与混淆矩阵独立数值校核",()=>{
  near(Labs.sigmoid(0),.5);near(Labs.sigmoid(2)+Labs.sigmoid(-2),1);
  const p=Labs.softmax([1,2,3]),shift=Labs.softmax([1001,1002,1003]);near(p.reduce((a,b)=>a+b,0),1);p.forEach((v,i)=>near(v,shift[i]));
  near(Labs.gini(5,5),.5);near(Labs.gini(5,0),0);near(Labs.gini(4,1),.32);
  assert.deepEqual(Labs.metrics([[.8,1],[.7,0],[.2,1],[.1,0]],.5),{tp:1,fp:1,fn:1,tn:1});
  // 通过中心有限差分独立验证交叉熵梯度 p−y。
  const x=.7,h=1e-5,L=z=>Math.log(1+Math.exp(-z));near((L(x+h)-L(x-h))/(2*h),Labs.sigmoid(x)-1);
});
test("新数值题逐题复算答案",()=>{
  const computed={
    "ml-03-01-02":1/(1+Math.exp(0)),"ml-03-02-02":6/2,"ml-03-03-02":.25-1,
    "ml-03-03-03":((.5-0)*(-1)+(.5-1)*1)/2,"ml-03-04-02":.2*(-3),"ml-03-04-03":2-.1*(-.4+.5*2),
    "ml-04-01-01":Math.max(0,2-6+1),"ml-04-01-02":4*3+3,"ml-04-01-03":2*Math.max(0,4-1)+Math.max(0,1-4)+1,
    "ml-04-02-02":3*(-1)+2*4-2,"ml-04-02-03":2*(-2)+5,"ml-04-04-01":(2*3)*2,"ml-04-04-03":1-.1*(2*1-5)*2,
    "ml-05-01-03":(Math.abs(8-5)+Math.abs(8-8)+Math.abs(8-11))/3,"ml-05-02-02":(12-10)**2,"ml-05-02-03":6/Math.sqrt(4),
    "ml-05-03-02":5/100*100,"ml-05-04-01":12/(12+3),"ml-05-04-02":15/20,"ml-05-04-03":2/(2+8),
    "ml-06-01-02":6/10,"ml-06-01-03":(3*2)/(3*2+6),"ml-06-02-01":1-.5**2-.5**2,"ml-06-02-03":(2+4+9)/3,
    "ml-06-03-02":10+.25*4,"ml-06-04-03":3/5
  };
  const nums=fresh.flatMap(u=>u.questions).filter(q=>q.type==="n");
  assert.equal(nums.length,Object.keys(computed).length);
  for(const q of nums)near(q.answer,computed[q.id]);
});
