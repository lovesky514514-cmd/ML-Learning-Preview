(function(root) {
  "use strict";
  const DAY = 86400000, intervals = [0, 1, 3, 7, 14, 30];
  // 根据连续答对次数安排复习间隔，答错时立即重置。
  function score(previous, correct, now = Date.now()) {
    const streak = correct?Math.min((previous?.streak || 0)+1, 5): 0;
    return {
      streak,
      due: now+intervals[streak]*DAY,
      attempts: (previous?.attempts || 0)+1,
      correct: (previous?.correct || 0)+(correct?1: 0),
      last: now,
      lastCorrect: correct
    };
  }
  const empty = () => ({mastery: {}, completed: {}, pending: [], activeCourse: "ml", wrongbook: {}, firstAttempts: {}, exposures: {}});
  // 容错读取浏览器存储，旧版记录首次读取时迁移错题本。
  function get(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "{}");
      if(!raw || typeof raw !=="object" || Array.isArray(raw))return empty();
      const object = value => value && typeof value ==="object" && !Array.isArray(value)?value: {};
      const mastery = object(raw.mastery);
      return {
        ...empty(),
        ...raw,
        mastery,
        firstAttempts: object(raw.firstAttempts),
        exposures: object(raw.exposures),
        completed: object(raw.completed),
        pending: Array.isArray(raw.pending)?raw.pending: [],
        wrongbook: raw.wrongbook ==null?migrateWrongbook(mastery): object(raw.wrongbook)
      };
    }
    catch {
      return empty();
    }
  }
  function put(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  // 历史上答错过的题即使已经订正也应进入错题本。
  function migrateWrongbook(mastery = {}) {
    return Object.fromEntries(Object.entries(mastery).filter(([, v]) => (v.attempts || 0)>(v.correct || 0)).map(([id, v]) => [id, {active: true, wrongCount: v.attempts-v.correct, manual: false, added: v.last || 0, lastWrong: v.lastCorrect?0: v.last || 0}]));
  }
  // 以 active 标记保留移出记录，避免旧数据迁移重新收录。
  function changeWrongbook(book, id, action, now = Date.now()) {
    const previous = book[id] || {active: false, wrongCount: 0, manual: false, added: now, lastWrong: 0};
    if(action ==="wrong") {
      book[id] = {...previous, active: true, wrongCount: previous.wrongCount+1, lastWrong: now, added: previous.active?previous.added: now};
    }
    else if(action ==="add") {
      book[id] = {...previous, active: true, manual: true, added: previous.active?previous.added: now};
    }
    else if(action ==="remove") {
      book[id] = {...previous, active: false};
    }
    return book[id];
  }
  // 查看答案记录为学习行为；仅真实提交更新正确率和错题本。
  function recordAttempt(state, id, value, correct, assistance, revealed, now = Date.now()) {
    state.firstAttempts ||= {};
    state.exposures ||= {};
    if(revealed) {
      state.exposures[id] = (state.exposures[id] || 0)+1;
      return;
    }
    const aided = Math.max(assistance, state.exposures[id] ? 3 : 0);
    if(!state.firstAttempts[id] && !state.mastery[id]?.attempts)
      state.firstAttempts[id] = {value, correct, assistance: aided, ts: now};
    state.mastery[id] = {...score(state.mastery[id], correct, now), lastValue: value, lastAssistance: aided};
    if(!correct) {
      const entry = changeWrongbook(state.wrongbook, id, "wrong", now);
      entry.lastValue = value;
    }
  }
  const api = {recordAttempt, score, empty, get, put, DAY, migrateWrongbook, changeWrongbook};
  if(typeof module !=="undefined")module.exports = api; else root.LearningState = api;
})(typeof window ==="undefined"?globalThis: window);
