(function(root) {
  const clone = v => JSON.parse(JSON.stringify(v));
  const initial = q => q.type ==="m" || q.type ==="o"?[]: q.type ==="p"?q.items.map(() => ""): null;
  // 使用 Fisher–Yates 洗牌，只改变展示索引，不改题库答案。
  function shuffleOptions(q, random = Math.random) {
    const order = (q.options || []).map((_, i) => i);
    for(let i = order.length-1; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  // 旧草稿没有排列字段时补全；异常排列不影响原始作答索引。
  function restoreOrder(q, order) {
    const n = q.options?.length || 0;
    return Array.isArray(order) && order.length ===n && new Set(order).size ===n &&
      order.every(i => Number.isInteger(i) && i>=0 && i<n) ? order : shuffleOptions(q);
  }
  // 题号和题目版本组成草稿签名，题库变更后不复用旧草稿。
  function create(questions, saved) {
    const signature = questions.map(q => q.id+":"+q.version).join("|");
    if(saved?.signature ===signature && Array.isArray(saved.items) && saved.items.length ===questions.length &&
    Number.isInteger(saved.index) && saved.index>=0 && saved.index<questions.length &&
    saved.items.every((item, i) => item && Number.isInteger(item.attempts) && item.attempts>=0 &&
    Number.isInteger(item.help) && item.help>=0 && item.help<=3 && typeof item.checked ==="boolean" &&
    (!item.checked || item.last) && (!["m", "o", "p"].includes(questions[i].type) || Array.isArray(item.value)))) {
      const session = clone(saved);
      // 恢复排列及原始选项索引，保证切题、刷新、订正一致。
      session.items.forEach((item, i) => { item.order = restoreOrder(questions[i], item.order); });
      return session;
    }
    return {
      signature,
      index: 0,
      items: questions.map(q => ({value: initial(q), order: shuffleOptions(q), help: 0, checked: false, first: null, last: null, attempts: 0}))
    };
  }
  // 保留首次提交快照，之后的重答只更新最近一次记录。
  function submit(item, correct, revealed = false) {
    if(item.checked)return null;
    const attempt = {
      value: clone(revealed?null: item.value),
      correct: revealed ? false : !!correct,
      assistance: revealed ? 4 : Math.max(item.help, item.exposed || item.first?.revealed ? 3 : 0),
      revealed,
      retry: item.attempts>0
    };
    if(revealed)item.exposed = true;
    item.attempts++;
    item.checked = true;
    item.last = attempt;
    if(!item.first)item.first = clone(attempt);
    return attempt;
  }
  // 重答清空当前输入，但不覆盖首次成绩或提示记录。
  function retry(item, q) {
    if(!item.checked)return false;
    item.checked = false;
    item.value = initial(q);
    return true;
  }
  // 校验输入类型、完整性与选项范围，防止异常草稿导致崩溃。
  function valid(q, v) {
    if(q.type ==="p")return Array.isArray(v) && v.length ===(q.items?.length ?? v.length) && v.length>0 && v.every(x => typeof x ==="string" && x.trim() !=="" && (!q.options || q.options.includes(x)));
    if(q.type ==="o" || q.type ==="m") {
      if(!Array.isArray(v) || !v.length || new Set(v).size !==v.length)return false;
      if(q.options && v.some(i => !Number.isInteger(i) || i<0 || i>=q.options.length))return false;
      return q.type ==="m" || v.length ===q.options.length;
    }
    if(q.type ==="f" || q.type ==="n")return v !==null && v !==undefined && String(v).trim() !=="" && (q.type !=="n" || Number.isFinite(Number(v)));
    return v !==null && v !==undefined && (q.type !=="s" || Number.isInteger(v) && (!q.options || v>=0 && v<q.options.length));
  }
  // 独立正确率只统计未使用提示的首次提交。
  function result(session) {
    const items = session.items;
    return {
      complete: items.every(x => x.checked && x.last),
      first: items.filter(x => x.first?.correct && x.first.assistance ===0).length,
      correct: items.filter(x => x.checked && x.last?.correct && !x.last.revealed).length,
      assisted: items.filter(x => x.first?.assistance>0).length,
      total: items.length
    };
  }
  const api = {create, submit, retry, valid, result, shuffleOptions};
  if(typeof module !=="undefined")module.exports = api; else root.QuizState = api;
})(typeof window ==="undefined"?globalThis: window);
