const test = require("node:test");
const assert = require("node:assert/strict");
const Quiz = require("../core/quiz-state.js");
const State = require("../core/state.js");
const Science = require("../core/science.js");

// 异常草稿与非数组输入不得导致题目渲染或校验崩溃。
test("草稿题号越界时恢复初始会话", () => {
  const questions = [{id: "a", version: 1, type: "s", options: ["A", "B"]}];
  const draft = Quiz.create(questions);
  draft.index = 100;
  assert.equal(Quiz.create(questions, draft).index, 0);
  draft.index = 0;
  draft.items[0].help = -1;
  assert.equal(Quiz.create(questions, draft).items[0].help, 0);
});

test("选项越界、重复选项与不完整配对均无效", () => {
  const options = ["A", "B"];
  assert.equal(Quiz.valid({type: "s", options}, 2), false);
  assert.equal(Quiz.valid({type: "m", options}, null), false);
  assert.equal(Quiz.valid({type: "m", options}, [0, 0]), false);
  assert.equal(Quiz.valid({type: "o", options}, [1, 1]), false);
  assert.equal(Quiz.valid({type: "o", options}, [1, 0]), true);
  assert.equal(Quiz.valid({type: "p", options, items: ["a", "b"]}, ["A"]), false);
});

test("错误存储结构恢复为有效状态", () => {
  global.localStorage = {getItem: () => JSON.stringify({pending: null, mastery: null, completed: [], wrongbook: []})};
  try {
    const state = State.get("invalid");
    assert.deepEqual(state.pending, []);
    assert.deepEqual(state.mastery, {});
    assert.deepEqual(state.completed, {});
    assert.deepEqual(state.wrongbook, {});
  } finally {
    delete global.localStorage;
  }
});

test("空样本不产生 NaN 误差", () => {
  assert.throws(() => Science.mae([], 1, 0), RangeError);
});
