const test = require("node:test"), assert = require("node:assert/strict");
const Quiz = require("../core/quiz-state.js"), Lab = require("../core/lab-model.js"), Science = require("../core/science.js");
test("草稿恢复且重答不覆盖首次记录", () => {
  const qs = [{id: "a", version: 1, type: "s"}, {id: "b", version: 1, type: "f"}], s = Quiz.create(qs), a = s.items[0];
  a.value = 1;
  const first = Quiz.submit(a, false);
  assert.equal(first.retry, false);
  assert.equal(Quiz.submit(a, true), null);
  Quiz.retry(a, qs[0]);
  a.value = 2;
  assert.equal(Quiz.submit(a, true).retry, true);
  assert.equal(a.first.correct, false);
  assert.equal(a.last.correct, true);
  s.index = 1;
  s.items[1].value = "draft";
  const restored = Quiz.create(qs, s);
  assert.deepEqual(restored, s);
  assert.notEqual(restored, s);
  assert.equal(Quiz.create([{...qs[0], version: 2}, qs[1]], s).items[0].first, null);
});
test("六种题型的完整与不完整输入", () => {
  for(const [q, yes, no] of [[{type: "s"}, 0, null], [{type: "m"}, [1], []], [{type: "o", options: [1, 2]}, [0, 1], [0]], [{type: "p"}, ["a", "b"], ["a", ""]], [{type: "f"}, "机器学习", " "], [{type: "n"}, "0", "abc"]]) {
    assert(Quiz.valid(q, yes));
    assert(!Quiz.valid(q, no));
  }
});
test("查看答案不计独立正确，订正单独记录", () => {
  const q = {id: "x", version: 1, type: "s"}, s = Quiz.create([q]), a = s.items[0];
  a.help = 3;
  assert.equal(Quiz.submit(a, false, true).assistance, 4);
  Quiz.retry(a, q);
  a.value = 1;
  Quiz.submit(a, true);
  assert.deepEqual(Quiz.result(s), {complete: true, first: 0, correct: 1, assisted: 1, total: 1});
});
test("最小二乘最优性、整数迭代刻度与奇异斜率", () => {
  const data = Lab.fresh(), s = Lab.leastSquares(data);
  assert(Science.cost(data, s.w, s.b)<Science.cost(data, 0, 1));
  assert(Science.gradient(data, s.w, s.b).every(x => Math.abs(x)<1e-10));
  assert.equal(Lab.leastSquares([[1, 1], [1, 2]]), null);
  for(let n of [0, 1, 5, 10, 99, 1000]) {
    const t = Lab.iterationTicks(n);
    assert(t.every(Number.isInteger));
    assert(t.at(-1)>n);
  }
  assert.equal(Lab.residualSquares(data, 0, 1).reduce((a, b) => a+b, 0)/(2*data.length), Science.cost(data, 0, 1));
});
test("六个完整引导脚本与双特征样本", () => {
  assert.equal(Object.keys(Lab.scripts).length, 6);
  for(const a of Object.values(Lab.scripts)) {
    assert(a.length>=3);
    assert.equal(new Set(a.map(x => x.target)).size, a.length);
  }
  const p = Lab.planePoints();
  assert.equal(p.length, 20);
  assert(Math.max(...p.map(x => x[0]))-Math.min(...p.map(x => x[0]))>4);
  assert(Math.max(...p.map(x => x[1]))-Math.min(...p.map(x => x[1]))>4);
});
test("诊断使用真实代价、投影轴、分类和相机角度", () => {
  const m = {points: Lab.fresh(), w: 0, b: 1, rate: .03, t: 1, threshold: 3.6};
  assert.equal(Lab.diagnose("train", m, Science).kind, "ok");
  assert.equal(Lab.diagnose("train", {...m, rate: .35}, Science).kind, "bad");
  assert.deepEqual(Lab.diagnose("train", {...m, rate: .35}, Science).keys, ["rate"]);
  assert.equal(Lab.diagnose("train", {...m, rate: 0}, Science).kind, "warn");
  assert.equal(Lab.diagnose("plane", m, Science, {elevation: 3}).kind, "bad");
  assert.equal(Lab.diagnose("lift", {...m, t: 0}, Science, {elevation: 89}).kind, "ok");
  assert.equal(Lab.diagnose("lift", {...m, threshold: .5}, Science, {rings: [[1, 0, 0], [2, 0, 1]]}).kind, "bad");
  assert.deepEqual(Lab.diagnose("projection", m, Science, {axisError: "ax"}).keys, ["ax"]);
  assert(Object.values(Lab.cards).every(cards => cards.length ===3));
});
