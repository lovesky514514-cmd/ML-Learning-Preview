(function() {
  "use strict";
  // 创建可恢复的答题会话；持久化由页面传入的接口负责。
  function mount(container, unit, questions, api) {
    const {el, button} = api, session = QuizState.create(questions, api.draft);
    const persist = () => api.saveDraft?.(session);
    // 首次显示即保存排列，尚未作答就刷新也不会重新洗牌。
    persist();
    const types = {s: "单选题", m: "多选题", n: "计算题", f: "填空题", o: "排序题", p: "配对题"};
    // 将六类题型的结构化答案转换为学生可读文本。
    function answerText(q) {
      if(q.type ==="s")return q.options[q.answer];
      if(q.type ==="n")return String(q.answer);
      if(q.type ==="f")return q.answer.join(" / ");
      if(q.type ==="p")return q.items.map((x, i) => x+" → "+q.answer[i]).join("；");
      return q.answer.map(i => q.options[i]).join(q.type ==="o"?" → ": "；");
    }
    // 示意图与题目计算共用科学内核，不把虚构结果画成真实轨迹。
    function figure(kind) {
      const canvas = el("canvas", "plot"), compact = innerWidth<=680, W = compact?360: 720, H = compact?270: 310, L = compact?42: 56, R = 25, T = 25, B = 45;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      const axis = (maxX, maxY, unitX, unitY) => {
        const x = v => L+v/maxX*(W-L-R), y = v => H-B-v/maxY*(H-T-B);
        ctx.fillStyle = "#fbfdfd";
        ctx.fillRect(0, 0, W, H);
        ctx.font = "14px system-ui";
        ctx.fillStyle = "#4f6477";
        for(let i = 0; i<=4; i++) {
          const val = maxY*i/4;
          line(L, y(val), W-R, y(val), "#dee8ec", 1);
          ctx.fillStyle = "#4f6477";
          ctx.fillText(Number(val.toFixed(1)), 9, y(val)+4);
        }
        line(L, T, L, H-B, "#677b89", 1.6);
        line(L, H-B, W-R, H-B, "#677b89", 1.6);
        ctx.fillText(unitY, L, 18);
        ctx.fillText(unitX, W-R-90, H-12);
        return [x, y];
      };
      function line(x1, y1, x2, y2, color, width = 3) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      function dot(x, y, color, r = 6) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI*2);
        ctx.fill();
      }
      function text(label, x, y, color = "#4f6477") {
        ctx.fillStyle = color;
        ctx.fillText(label, x, y);
      }
      if(kind ==="distance") {
        const [x, y] = axis(6, 8, "坐标 x", "坐标 y");
        dot(x(1), y(2), "#3169aa");
        dot(x(4), y(6), "#176c70");
        line(x(1), y(2), x(4), y(2), "#97acb8");
        line(x(4), y(2), x(4), y(6), "#97acb8");
        line(x(1), y(2), x(4), y(6), "#c78323");
        text("P(1,2)", x(1)-8, y(2)+22);
        text("Q(4,6)", x(4)+8, y(6)-8);
      } else if(kind ==="slopes") {
        const [x, y] = axis(5, 12, "输入 x", "预测 y");
        line(x(0), y(2), x(5), y(11), "#176c70");
        line(x(0), y(2), x(5), y(5.5), "#c78323");
        dot(x(0), y(2), "#3169aa");
        text("A", x(5)-20, y(11)-9, "#176c70");
        text("B", x(5)-20, y(5.5)-9, "#9a661f");
      } else if(kind ==="scatter") {
        const [x, y] = axis(6, 12, "面积（示意）", "成交价（示意）");
        [[1, 2], [2, 4], [3, 4.8], [4, 7], [5, 8.5]].forEach(p => dot(x(p[0]), y(p[1]), "#3169aa"));
      } else {
        const data = [[-1, -1], [0, 0], [1, 1]],
          rates = [.1, 2.5],
          traces = rates.map(rate => {
          let w = -2, b = 2, history = [Science.cost(data, w, b)];
          for(let i = 0; i<4; i++) {
            let r = Science.step(data, w, b, rate);
            w = r.w;
            b = r.b;
            history.push(r.cost);
          }
          return history;
        });
        const [x, y] = axis(4, Math.ceil(Math.max(...traces.flat())), "迭代次数", "代价 J");
        traces.forEach((a, k) => {
          const color = k?"#c78323": "#176c70";
          a.forEach((v, i) => {
            if(i)line(x(i-1), y(a[i-1]), x(i), y(v), color);
            dot(x(i), y(v), color);
          });
        });
        for(let i = 0; i<=4; i++)text(String(i), x(i)-3, H-B+19);
        text("学习率 0.1", L+10, T+19, "#176c70");
        text("学习率 2.5", L+120, T+19, "#9a661f");
      }
      canvas.setAttribute("aria-label", kind ==="slopes"?"两条直线截距均为2，A在B上方且更陡": kind ==="distance"?"点P(1,2)与Q(4,6)及其横纵坐标差": kind ==="scatter"?"五个房价观测点的散点图": "同一数据下两种步长的真实代价轨迹，0.1下降，2.5上升");
      const wrap = el("div");
      wrap.append(canvas);
      return wrap;
    }
    // 切题前保存草稿，避免返回上一题时丢失输入。
    function navigate(i) {
      session.index = i;
      persist();
      render();
      window.scrollTo(0, 0);
    }
    // 单题渲染使用会话状态重建界面，避免控件状态与记录脱节。
    function render() {
      const index = session.index, q = questions[index], item = session.items[index], checked = item.checked, last = item.last;
      const valid = () => QuizState.valid(q, item.value);
      container.replaceChildren();
      const wrap = el("div", "quiz-shell"), top = el("div", "quiz-top");
      const exit = button("×", () => {
        persist();
        api.finish(false);
      }, "quiz-exit");
      exit.setAttribute("aria-label", "保存并退出");
      top.append(exit);
      const completed = session.items.filter(x => x.checked).length, progress = el("div", "progress-bar"), fill = el("span");
      fill.style.width = completed/questions.length*100+"%";
      progress.append(fill);
      progress.setAttribute("role", "progressbar");
      progress.setAttribute("aria-valuemin", "0");
      progress.setAttribute("aria-valuemax", questions.length);
      progress.setAttribute("aria-valuenow", completed);
      top.append(progress, el("span", "small muted", index+1+" / "+questions.length));
      wrap.append(top);
      const jump = el("nav", "question-jump");
      jump.setAttribute("aria-label", "题号导航");
      session.items.forEach((a, i) => {
        const b = button(String(i+1), () => navigate(i), "question-number"+(i ===index?" current": "")+(a.checked?(a.last?.revealed?" seen": a.last?.correct?" good": " bad"): ""));
        b.setAttribute("aria-label", "第 "+(i+1)+" 题"+(a.checked?(a.last?.revealed?"，已查看答案": a.last?.correct?"，已答对": "，待改正"): "，待提交"));
        if(i ===index)b.setAttribute("aria-current", "step");
        jump.append(b);
      });
      wrap.append(jump);
      const card = el("section", "quiz-body"), ctx = api.context?.(q) || unit, meta = el("div", "quiz-meta");
      meta.append(el("span", "quiz-location", "第 "+Number(q.chapter)+" 章 / "+ctx.title), el("span", "pill", types[q.type]));
      if(item.attempts>0 && !checked)meta.append(el("span", "pill gold", "重新练习"));
      if(api.inWrongbook && api.changeBook) {
        const bookActions = el("div", "quiz-book-actions");
        let confirming = false;
        const bookmark = button("", () => {
          const active = api.inWrongbook(q);
          if(active && !confirming) {
            confirming = true;
            refreshBookmark();
            return;
          }
          api.changeBook(q, active?"remove": "add");
          confirming = false;
          refreshBookmark();
        }, "quiz-bookmark");
        const cancel = button("取消", () => {
          confirming = false;
          refreshBookmark();
          bookmark.focus();
        }, "quiet");
        // 移出需二次确认；订正正确不会自动删除错题。
        function refreshBookmark() {
          const active = api.inWrongbook(q);
          bookmark.textContent = confirming?"确认移出": active?"✓ 已收录": "＋ 加入错题本";
          bookmark.setAttribute("aria-pressed", String(active));
          bookmark.setAttribute("aria-label", confirming?"确认移出错题本": active?"移出错题本": "加入错题本");
          bookmark.classList.toggle("remove", confirming);
          cancel.hidden = !confirming;
        }
        bookActions.append(bookmark, cancel);
        refreshBookmark();
        meta.append(bookActions);
      }
      card.append(meta, el("h2", "question", q.prompt));
      if(q.figure)card.append(figure(q.figure));
      const questionArea = el("div", "quiz-question-area");
      while(card.firstChild)questionArea.append(card.firstChild);
      const interaction = el("div", "quiz-interaction");
      interaction.append(el("h3", "quiz-answer-title", q.type ==="m"?"选择所有正确项":"作答"));
      card.append(questionArea, interaction);
      const options = el("div", "option-grid");
      let check;
      // 只有完整有效的作答才允许检查，并立即保存草稿。
      function update() {
        persist();
        if(check)check.disabled = !valid() || checked;
      }
      function tag(node, good, label) {
        node.classList.add(good?"correct-option": "wrong-option");
        node.append(el("span", "answer-indicator", label));
      }
      function reference(node, label) {
        node.classList.add("reference-option");
        node.append(el("span", "answer-indicator", label));
      }
      if(["s", "m", "o"].includes(q.type)) {
        if(q.type ==="o")options.append(el("p", "small muted", "依次选择步骤，按所选顺序排列。"));
        const list = el("div", "option-grid");
        options.append(list);
        // 排序反馈按学生作答顺序呈现；未提交时允许重排。
        function refresh() {
          list.replaceChildren();
          // 展示字母取当前位置，提交值始终使用题库原始索引。
          const order = q.type ==="o" && checked && last.revealed?q.answer:q.type ==="o" && checked?[...item.value, ...item.order.filter(i => !item.value.includes(i))]: item.order;
          order.forEach((i, displayIndex) => {
            const hit = q.type ==="s"?item.value ===i: item.value.includes(i), pos = q.type ==="o"?item.value.indexOf(i): -1;
            const node = button("", () => {
              if(checked)return;
              if(q.type ==="s")item.value = i; else if(q.type ==="m")item.value = hit?item.value.filter(v => v !==i): [...item.value, i]; else if(!hit)item.value.push(i);
              refresh();
              update();
            }, "option"+(hit?" selected": ""));
            node.disabled = checked || (q.type ==="o" && hit);
            node.setAttribute("aria-pressed", String(hit));
            node.append(el("span", "option-k", q.type ==="o" && checked && last.revealed?String(displayIndex+1): q.type ==="o" && hit?String(pos+1): String.fromCharCode(65+displayIndex)), el("span", "option-text", q.options[i]));
            if(checked) {
              if(q.type ==="o") {
                if(last.revealed)reference(node, "第 "+(q.answer.indexOf(i)+1)+" 步"); else if(hit)tag(node, q.answer[pos] ===i, q.answer[pos] ===i?"✓ 顺序正确": "✗ 应为第 "+(q.answer.indexOf(i)+1)+" 步");
              }
              else {
                const correct = q.type ==="s"?q.answer ===i: q.answer.includes(i);
                if(last.revealed) { if(correct)reference(node, "参考答案"); }
                else if(correct)tag(node, true, hit?"✓ 正确": "正确选项"); else if(hit)tag(node, false, "✗ 选错");
              }
            }
            list.append(node);
          });
          if(q.type ==="o" && !checked)list.append(button("重新排序", () => {
            item.value = [];
            refresh();
            update();
          }, "secondary"));
        }
        refresh();
      } else if(q.type ==="p") {
        q.items.forEach((label, i) => {
          const row = el("div", "pair-row"), select = el("select"), blank = el("option", "", "请选择");
          blank.value = "";
          select.append(blank);
          item.order.forEach(i => {
            const v = q.options[i], o = el("option", "", v);
            o.value = v;
            select.append(o);
          });
          select.value = item.value[i];
          select.disabled = checked;
          select.setAttribute("aria-label", label);
          select.onchange = () => {
            item.value[i] = select.value;
            update();
          };
          row.append(el("span", "", label), select);
          if(checked) {
            if(last.revealed)reference(row, "参考："+q.answer[i]);
            else { const good = item.value[i] ===q.answer[i]; tag(row, good, (good?"✓ ": "✗ 正确：")+q.answer[i]); }
          }
          options.append(row);
        });
      } else {
        const field = el("div", "input-answer"), input = el("input", "text-input");
        input.type = q.type ==="n"?"number": "text";
        if(q.type ==="n")input.step = "any";
        input.placeholder = q.type ==="n"?"输入计算结果": "填写答案";
        input.setAttribute("aria-label", "填写答案");
        input.value = item.value ?? "";
        input.disabled = checked;
        input.oninput = () => {
          item.value = input.value;
          update();
        };
        input.addEventListener("keydown", e => {
          if(e.key ==="Enter" && valid() && !checked)check.click();
        });
        field.append(input);
        if(checked && last.revealed)reference(field, "参考："+answerText(q));
        else if(checked)tag(field, last.correct, last.correct?"✓ 正确":"✗ 正确答案："+answerText(q));
        options.append(field);
      }
      interaction.append(options);
      // 提交只记录一次；查看答案不能计为独立正确。
      function submit(revealed = false) {
        if(checked || (!revealed && !valid()))return;
        if(api.wasExposed?.(q))item.exposed = true;
        const a = QuizState.submit(item, !revealed && Science.mark(q, item.value), revealed);
        if(!a)return;
        api.record(q, a.value, a.correct, a.assistance, a.retry, a.revealed);
        persist();
        render();
      }
      if(!checked) {
        const hints = el("section", "hint-area"), head = el("div", "hint-head"), list = el("div", "hint-list"), texts = QuestionHints(q, ctx);
        head.append(el("strong", "", "需要帮助？"), el("span", "small muted", item.help+" / 3"));
        const next = button("提示 "+(item.help+1), () => {
          item.help = Math.min(3, item.help+1);
          persist();
          refreshHints();
        }, "secondary hint-button");
        const reveal = button("查看答案", () => {
          if(confirm("查看答案不计作答成绩。之后可以重新练习。"))submit(true);
        }, "secondary hint-button");
        // 三段提示逐级展开，答案查看与正式练习成绩分离。
        function refreshHints() {
          list.replaceChildren();
          for(let i = 0; i<item.help; i++) {
            const h = el("div", "hint-step");
            h.append(el("span", "hint-number", String(i+1)), el("span", "", texts[i]));
            list.append(h);
          }
          next.textContent = "提示 "+(item.help+1);
          head.lastChild.textContent = item.help+" / 3";
          next.hidden = item.help ===3;
          reveal.hidden = item.help<3;
        }
        hints.append(head, list, next, reveal);
        refreshHints();
        interaction.append(hints);
      } else {
        const feedback = el("div", "quiz-feedback "+(last.revealed?"reference":last.correct?"success": "wrong"));
        feedback.setAttribute("role", "status");
        feedback.append(el("strong", "", last.revealed?"已查看参考答案 · 本次未作答："+answerText(q): last.correct?"✓ 回答正确！": "✗ 回答错误 · 正确答案："+answerText(q)), el("p", "", q.explanation));
        interaction.append(feedback);
        const first = item.first;
        interaction.append(el("p", "attempt-note", first.revealed?"首次查看了答案 · 重答属于订正": "首次作答："+(first.correct?"正确":"错误")+(first.assistance?"（使用提示）":"（独立）")));
        // 按需加载班级统计；访客只显示未连接状态。
        const stats = el("details", "class-stats");
        stats.append(el("summary", "", "查看同学作答统计"));
        stats.addEventListener("toggle", async() => {
          if(!stats.open || stats.dataset.loaded)return;
          stats.dataset.loaded = "1";
          try {
            const r = await api.classStats?.(q);
            if(!r?.available) {
              stats.append(el("p", "small muted", r?.reason || "公开体验暂未连接班级数据"));
              return;
            }
            stats.append(el("p", "", "首次独立作答 "+r.total+" 人 · 正确率 "+Math.round(r.rate*100)+"%"));
            for(const o of r.options || []) {
              const row = el("div", "distribution"), m = el("meter");
              m.min = 0;
              m.max = 1;
              m.value = o.count/r.total;
              row.append(el("span", "", o.label), m, el("b", "", Math.round(o.count/r.total*100)+"%"));
              stats.append(row);
            }
          } catch {
            stats.append(el("p", "small muted", "班级数据暂不可用"));
          }
        });
        if(api.classStats)interaction.append(stats);
      }
      const footer = el("div", "quiz-footer"), prev = button("← 上一题", () => navigate(index-1), "secondary");
      prev.disabled = index ===0;
      footer.append(prev);
      const actions = el("div", "quiz-actions");
      if(checked)actions.append(button("重新答题", () => {
        QuizState.retry(item, q);
        persist();
        render();
      }, "secondary"));
      else {
        check = button("检查答案", () => submit(), "primary");
        actions.append(check);
        update();
      }
      const next = button(index ===questions.length-1?"查看本轮结果": "下一题 →", () => {
        if(index<questions.length-1)return navigate(index+1);
        const result = QuizState.result(session);
        if(!result.complete)return navigate(session.items.findIndex(x => !x.checked));
        api.finish(true, result.correct, result.total, result.assisted, result.first);
      }, checked?"primary": "secondary");
      next.disabled = index ===questions.length-1 && !checked;
      actions.append(next);
      footer.append(actions);
      wrap.append(card, footer);
      container.append(wrap);
    }
    render();
  }
  window.Quiz = {mount};
})();
