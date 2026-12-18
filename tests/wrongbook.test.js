const test = require("node:test"), assert = require("node:assert/strict"), State = require("../core/state.js");
test("历史错题在订正后仍可迁移", () => {
  const book = State.migrateWrongbook({a: {attempts: 4, correct: 3, lastCorrect: true, last: 30}, b: {attempts: 2, correct: 2}});
  assert.equal(book.a.wrongCount, 1);
  assert.equal(book.a.active, true);
  assert.equal(book.b, undefined);
});
test("错题保留、手动移出及再次答错后收录", () => {
  const b = {};
  State.changeWrongbook(b, "a", "wrong", 10);
  assert.equal(b.a.active, true);
  State.changeWrongbook(b, "a", "wrong", 20);
  assert.equal(b.a.wrongCount, 2);
  State.changeWrongbook(b, "a", "remove", 30);
  assert.equal(b.a.active, false);
  assert.equal(b.a.wrongCount, 2);
  State.changeWrongbook(b, "a", "wrong", 40);
  assert.equal(b.a.active, true);
  assert.equal(b.a.wrongCount, 3);
  State.changeWrongbook(b, "b", "add", 50);
  assert.equal(b.b.active, true);
  assert.equal(b.b.wrongCount, 0);
  State.changeWrongbook(b, "b", "remove", 60);
  assert.equal(b.b.active, false);
});
test("已移出记录不会在迁移时重新收录", () => {
  const raw = {mastery: {a: {attempts: 2, correct: 1}}, wrongbook: {a: {active: false, wrongCount: 1}}};
  global.localStorage = {getItem: () => JSON.stringify(raw)};
  assert.equal(State.get("test").wrongbook.a.active, false);
  delete global.localStorage;
});
