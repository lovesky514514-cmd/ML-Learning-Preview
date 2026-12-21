(function() {
  "use strict";
  // 仅静态站使用的示范纸，不会提交或冒充正式成绩。
  const demo = [
    {id: "1", type: "s", prompt: "某实验室根据传感器数据和已有故障标签训练分类器。这属于哪种学习范式？", options: ["无监督学习", "监督学习", "强化学习"], answer: 1},
    {id: "2", type: "n", prompt: "五个预测绝对误差分别是 2、4、6、8、10。平均绝对误差是多少？", answer: 6},
    {id: "3", type: "s", prompt: "在已有训练集和验证集时，测试集通常用于什么？", options: ["调整模型参数", "选择超参数", "最终独立评价"], answer: 2},
    {id: "4", type: "n", prompt: "模型 ŷ=3x+2，当 x=5 时，预测值是多少？", answer: 17}
  ];
  // 考核入口按公开体验和已登录学生区分。
  function mount(container, api) {
    const {el, button, card, request, account, preview, openLogin, toast} = api;
    const formHost = el("div");
    let busy = false;
    const title = el("div", "page-header");
    title.append(el("h1", "", "正式考核"));
    container.append(title);
    const rule = card("提交规则");
    rule.append(el("p", "", "每章 8 题，总分 100。每题 12.5 分，所有题目作答后才能交卷。"), el("p", "small muted", "考核不提供提示或答案，交卷后不可修改；平时练习、提示与答案查看不计入正式成绩。"));
    container.append(rule);
    if(preview || account?.demo || !account) {
      const c = card("尚未连接课堂考核");
      c.append(el("p", "muted", (preview || account?.demo)?"当前仅提供体验卷，不提交正式成绩。": "请先登录课堂测试账号。"), button((preview || account?.demo)?"体验考核流程": "学生登录", () => (preview || account?.demo)?paper({questions: demo, exam_id: "demo", chapter: "demo"}, true): openLogin(), "primary"));
      container.append(c, formHost);
      return;
    }
    const chapters = el("div");
    container.append(chapters, formHost);
    // 读取服务端考核状态，提交过的试卷不可再次开启。
    async function refresh() {
      try {
        const status = await request("/api/exams");
        chapters.replaceChildren();
        for(const [id, name] of [["01", "机器学习导论与学习范式"], ["02", "线性回归与梯度下降"]]) {
          const c = card();
          c.classList.add("exam-card");
          c.append(el("h2", "", name));
          const info = status[id];
          c.append(el("span", "pill", info?.submitted?"已交卷 · "+info.score+" 分": info?"考核进行中": "未开始"));
          const start = button(info?"继续考核": "开始考核", async() => {
            if(busy)return;
            busy = true;
            start.disabled = true;
            try {
              paper(await request("/api/exam/start", {chapter: id}), false);
            } catch(e) {
              toast(e.message);
            } finally {
              busy = false;
              start.disabled = false;
            }
          }, "primary");
          start.disabled = !!info?.submitted;
          c.append(start);
          chapters.append(c);
        }
      } catch(e) {
        toast(e.message);
      }
    }
    // 体验卷在本地判分；正式试卷只向服务端提交作答。
    function paper(exam, example) {
      formHost.replaceChildren();
      if(!example)chapters.hidden = true;
      const answers = {};
      const box = card(example?"体验卷": "第 "+Number(exam.chapter)+" 章考核");
      const count = el("span", "small muted", "0 / "+exam.questions.length+" 已作答"),
        form = el("form", "exam-form"),
        submit = el("button", "primary", "确认交卷");
      submit.type = "submit";
      submit.disabled = true;
      // 全部题目已填写且无提交请求进行中时才允许交卷。
      function update() {
        const n = Object.keys(answers).length;
        count.textContent = n+" / "+exam.questions.length+" 已作答";
        submit.disabled = n !==exam.questions.length || busy;
      }
      exam.questions.forEach((q, i) => {
        const d = el("section", "exam-question");
        d.append(el("h3", "", (i+1)+". "+q.prompt));
        if(q.type ==="s") {
          // 展示顺序独立于服务端使用的原始选项索引。
          QuizState.shuffleOptions(q).forEach(j => {
            const op = q.options[j];
            const l = el("label"), r = el("input");
            r.type = "radio";
            r.name = "q-"+q.id;
            r.value = j;
            r.onchange = () => {
              answers[q.id] = j;
              update();
            };
            l.append(r, el("span", "", op));
            d.append(l);
          });
        } else {
          const input = el("input");
          input.type = "number";
          input.step = "any";
          input.placeholder = "输入数值";
          input.setAttribute("aria-label", "第 "+(i+1)+" 题答案");
          input.oninput = () => {
            if(input.value !=="" && Number.isFinite(Number(input.value)))answers[q.id] = input.value; else delete answers[q.id];
            update();
          };
          d.append(input);
        }
        form.append(d);
      });
      const footer = el("div", "exam-submit");
      footer.append(count, submit);
      form.append(footer);
      // 阻止重复提交；体验结果不向教师服务器发送。
      form.onsubmit = async e => {
        e.preventDefault();
        if(busy || Object.keys(answers).length !==exam.questions.length)return;
        if(!confirm(example?"完成体验卷？": "确认正式交卷？提交后不能修改。"))return;
        busy = true;
        update();
        try {
          let result;
          if(example) {
            const correct = exam.questions.filter(q => Science.mark(q, q.type ==="n"?answers[q.id]: Number(answers[q.id]))).length;
            result = {correct, total: exam.questions.length, score: correct/exam.questions.length*100};
          } else result = await request("/api/exam/submit", {exam_id: exam.exam_id, answers});
          box.replaceChildren(el("h2", "", example?"体验结果": "正式成绩已提交"), el("strong", "exam-score", result.score+" 分"), el("p", "", result.correct+" / "+result.total+" 道答对"), el("p", "small muted", example?"仅保存在本次页面体验，不计入课堂成绩。": "教师后台可查看并导出。"));
          box.append(button("返回", () => {
            formHost.replaceChildren();
            if(!example) {
              chapters.hidden = false;
              refresh();
            }
          }, "primary"));
        } catch(e) {
          toast(e.message);
        } finally {
          busy = false;
          update();
        }
      };
      box.append(form);
      formHost.append(box);
      box.scrollIntoView({block: "start"});
    }
    refresh();
  }
  window.Exam = {mount};
})();

