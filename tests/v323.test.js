const test = require("node:test"), assert = require("node:assert/strict");
const Quiz = require("../core/quiz-state"), Science = require("../core/science");
global.window = {};
require("../catalog");
const questions = window.COURSE_CATALOG.courses[0].chapters.flatMap(c => c.units.flatMap(u => u.questions));
delete global.window;

// 全部含选项题型只打乱显示索引，原始数据与判分依据保持不变。
test("对全部选择、配对和排序题进行索引洗牌", () => {
  const selectable = questions.filter(q => ["s", "m", "o", "p"].includes(q.type));
  const original = JSON.stringify(selectable);
  const s = Quiz.create(selectable);
  for(const [i, q] of selectable.entries()) {
    const order = s.items[i].order;
    assert.deepEqual([...order].sort((a,b) => a-b), q.options.map((_,j) => j));
    const value = q.type === "s" ? order.find(j => j === q.answer) :
      q.type === "m" ? order.filter(j => q.answer.includes(j)) :
      q.type === "o" ? q.answer.map(j => order[order.indexOf(j)]) :
      q.answer.map(v => q.options[order.find(j => q.options[j] === v)]);
    assert(Quiz.valid(q, value), q.id);
    assert(Science.mark(q, value), q.id);
  }
  assert.equal(JSON.stringify(selectable), original);
});

test("排列随草稿恢复，订正及切题不改变同轮顺序", () => {
  const q = {id:"a", version:1, type:"s", options:["甲","乙","丙"], answer:1};
  const s = Quiz.create([q]), a = s.items[0], order = [...a.order];
  a.value = order[0];
  const restored = Quiz.create([q], JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.items[0].order, order);
  assert.equal(restored.items[0].value, a.value);
  Quiz.submit(a, Science.mark(q,a.value));
  Quiz.retry(a,q);
  assert.deepEqual(a.order, order);
  assert.equal(a.value,null);
});

test("旧草稿与损坏排列迁移不改变原始答案索引", () => {
  const q = {id:"a",version:1,type:"m",options:["甲","乙","丙"],answer:[0,2]};
  const s = Quiz.create([q]);
  s.items[0].value = [2,0];
  Quiz.submit(s.items[0],true);
  delete s.items[0].order;
  const repaired = Quiz.create([q],s);
  assert.equal(repaired.items[0].first.correct,true);
  assert.deepEqual(repaired.items[0].value,[2,0]);
  assert.deepEqual([...repaired.items[0].order].sort((a,b)=>a-b),[0,1,2]);
  repaired.items[0].order = [0,0,99];
  assert.deepEqual([...Quiz.create([q],repaired).items[0].order].sort((a,b)=>a-b),[0,1,2]);
});

test("Fisher–Yates 可覆盖全部三选项排列", () => {
  const q = {options:["甲","乙","丙"]}, permutations = new Set();
  for(const a of [0,.4,.8])for(const b of [0,.7]) {
    const choices = [a,b];
    permutations.add(Quiz.shuffleOptions(q,()=>choices.shift()).join(","));
  }
  assert.equal(permutations.size,6);
});
