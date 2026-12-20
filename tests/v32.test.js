const test = require("node:test"), assert = require("node:assert/strict");
const Curriculum = require("../core/curriculum"), Quiz = require("../core/quiz-state");
const State = require("../core/state"), Lab = require("../core/lab-model");
global.window = {};
require("../catalog");
const units = window.COURSE_CATALOG.courses[0].chapters.flatMap(c => c.units);
delete global.window;

test("短关卡保留全部原始题目及唯一编号", () => {
  assert.equal(units.length, 16);
  let count = 0;
  for(const u of units) {
    const core = Curriculum.core(u), extra = Curriculum.extra(u);
    assert(core.length >= 2 && core.length <= 3);
    assert.equal(new Set([...core, ...extra].map(q => q.id)).size, u.questions.length);
    assert(Curriculum.example(u));
    assert(Curriculum.transfer(u, core[0]).id !== core[0].id);
    count += core.length + extra.length;
  }
  assert.equal(count, 128);
});
test("查看答案不增加提交、错误次数或独立成绩", () => {
  const state = State.empty();
  State.recordAttempt(state, "q", null, false, 4, true);
  assert.equal(state.exposures.q, 1);
  assert.equal(state.mastery.q, undefined);
  assert.equal(state.wrongbook.q, undefined);
  State.recordAttempt(state, "q", 1, true, 0, false);
  assert.equal(state.firstAttempts.q.assistance, 3);
  assert.equal(state.mastery.q.correct, 1);
});
test("真实错误永久收录，后续订正不改变首次作答", () => {
  const state = State.empty();
  State.recordAttempt(state, "q", 0, false, 0, false);
  State.recordAttempt(state, "q", 1, true, 0, false);
  assert.equal(state.wrongbook.q.active, true);
  assert.equal(state.wrongbook.q.lastValue, 0);
  assert.equal(state.firstAttempts.q.correct, false);
  State.changeWrongbook(state.wrongbook,"q","remove");
  assert.equal(state.wrongbook.q.active,false);
});
test("重答未提交时不允许结束本轮，揭晓不产生正确反馈", () => {
  const q = {id:"q",version:1,type:"s"}, s = Quiz.create([q]);
  const a = s.items[0];
  assert.equal(Quiz.submit(a, true, true).correct,false);
  assert.equal(Quiz.result(s).correct,0);
  Quiz.retry(a,q);
  assert.equal(Quiz.result(s).complete,false);
  a.value = 1;
  assert.equal(Quiz.submit(a,true).assistance,3);
  assert.equal(Quiz.result(s).first,0);
  assert.equal(Quiz.result(s).correct,1);
});
test("实验残差与课程采用相同方向，六项理解检查完整", () => {
  assert.equal(Lab.cards.fit[0][2],"e = ŷ − y");
  assert.equal(Lab.cards.plane[1][2],"e = ŷ − y");
  assert.equal(Object.keys(Lab.checks).length,6);
  for(const [prompt, opts, answer] of Object.values(Lab.checks)) {
    assert(prompt && opts.length === 2 && Number.isInteger(answer) && opts[answer]);
  }
});
