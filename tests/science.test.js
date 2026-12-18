const test = require("node:test"), assert = require("node:assert/strict");
const sci = require("../core/science.js"), state = require("../core/state.js");
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const sandbox = {window: {}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../catalog.js"), "utf8"), sandbox);
const catalog = sandbox.window.COURSE_CATALOG;
test("半均方代价与同步梯度", () => {
  const p = [[1, 1], [2, 2], [3, 3]];
  assert.equal(sci.cost(p, 1, 0), 0);
  assert.ok(Math.abs(sci.cost(p, 0, 0)-7/3)<1e-12);
  const [dw, db] = sci.gradient(p, 0, 0);
  assert.ok(Math.abs(dw+14/3)<1e-12);
  assert.equal(db, -2);
  const result = sci.step(p, 0, 0, .1);
  assert.ok(Math.abs(result.w-14/30)<1e-12);
  assert.equal(result.b, .2);
  assert.ok(result.cost<sci.cost(p, 0, 0));
});
test("有限差分核对梯度", () => {
  const p = [[1, 2], [3, 4], [4, 8]], w = 1.2, b = .4, h = 1e-6;
  const [dw, db] = sci.gradient(p, w, b);
  assert.ok(Math.abs(dw-(sci.cost(p, w+h, b)-sci.cost(p, w-h, b))/(2*h))<1e-7);
  assert.ok(Math.abs(db-(sci.cost(p, w, b+h)-sci.cost(p, w, b-h))/(2*h))<1e-7);
});
test("标准化、零方差、MAE", () => {
  assert.deepEqual(sci.standardize([3, 3]).values, [0, 0]);
  assert.equal(sci.mae([[1, 2], [2, 5]], 1, 0), 2);
  assert.deepEqual(sci.standardize([1, 3]).values, [-1, 1]);
});
test("复习间隔与错题立即进入复习", () => {
  let s = state.score(undefined, true, 0);
  assert.equal(s.due, state.DAY);
  s = state.score(s, true, 0);
  assert.equal(s.due, 3*state.DAY);
  s = state.score(s, false, 0);
  assert.equal(s.due, 0);
  assert.equal(s.streak, 0);
  assert.equal(s.attempts, 3);
});
test("前端全部原创题答案判分", () => {
  let n = 0;
  for(const course of catalog.courses)for(const ch of course.chapters)for(const u of ch.units)for(const q of u.questions) {
    n++;
    const a = q.type ==="f"?q.answer[0]: q.answer;
    assert.equal(sci.mark(q, a), true, q.id);
    if(q.type ==="n")assert.equal(sci.mark(q, a+100), false, q.id);
    if(q.type ==="s")assert.equal(sci.mark(q, (a+1)%q.options.length), false, q.id);
  }
  assert.equal(n, 128);
});

test("PCA: 重复特征的标准化数据保留全部方差", () => {
  const p = sci.pca2([[1, 2, 3, 4], [2, 4, 6, 8], [3, 6, 9, 12], [4, 8, 12, 16]]);
  assert.ok(Math.abs(p.ratio-1)<1e-9);
  assert.ok(p.coords.every(x => Math.abs(x[1])<1e-9));
});

test("128 道题的三段提示均存在、无空提示", () => {
  const vm = require("node:vm"), fs = require("node:fs");
  const sandbox = {window: {}};
  vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname, "../hints.js"), "utf8"), sandbox);
  let count = 0;
  for(const course of catalog.courses)for(const chapter of course.chapters)for(const unit of chapter.units)for(const q of unit.questions) {
    const h = sandbox.window.QuestionHints(q, unit);
    assert.equal(h.length, 3);
    assert.ok(h.every(s => s.trim().length>1), q.id);
    count++;
  }
  assert.equal(count, 128);
});
