(function() {
  "use strict";
  // DOM 创建与事件绑定集中封装，用户输入通过 textContent 写入。
  const $ = id => document.getElementById(id);
  const screen = $("screen"), nav = $("nav"), catalog = window.COURSE_CATALOG;
  const el = (tag, cls = "", txt) => {
    const node = document.createElement(tag);
    if(cls)node.className = cls;
    if(txt !==undefined)node.textContent = txt;
    return node;
  };
  const button = (txt, fn, cls = "secondary") => {
    const b = el("button", cls, txt);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };
  // 预建题目与关卡索引，避免渲染时反复遍历课程。
  const units = catalog.courses.flatMap(c => c.chapters.flatMap(ch => ch.units));
  const questions = units.flatMap(u => u.questions), byId = new Map(questions.map(q => [q.id, q]));
  const byUnit = new Map(units.map(u => [u.id, u]));
  // 公开体验不调用课堂 API；验收页使用独立浏览器存储。
  const preview = document.documentElement.dataset.mode ==="preview",
    qaMode = document.documentElement.dataset.scope ==="qa",
    guestKey = qaMode?"ml-v31-qa:guest": "ml-v2-preview:guest";
  const apiEnabled = !preview && location.protocol !=="file:";
  let account = null, state = LearningState.get(guestKey), key = guestKey, syncing = false, active = "ml", toastTimer;
  let labCleanup = null;
  const prefKey = qaMode?"ml-v31-qa-preferences": "ml-v3-preferences";
  const preferences = {
    collapsed: false,
    rightCollapsed: false,
    labCollapsed: false,
    motion: true,
    large: false,
    ...LearningState.get(prefKey).preferences
  };
  // 集中保存界面偏好，并同步导航与侧栏的可访问状态。
  function applyPreferences() {
    document.body.classList.toggle("nav-collapsed", preferences.collapsed);
    document.body.classList.toggle("rail-collapsed", preferences.rightCollapsed);
    document.body.classList.toggle("no-motion", !preferences.motion);
    document.body.classList.toggle("large-text", preferences.large);
    LearningState.put(prefKey, {preferences});
    $("menu").setAttribute("aria-expanded", String(!preferences.collapsed));
  }
  applyPreferences();
  const navItems = [
    ["learn", "学习路径", "M3 5h6v6H3z M13 13h8v8h-8z M6 11v6h7 M16 5h5v5h-5z"],
    ["practice", "错题复习", "M20 7a8 8 0 1 0 1 9 M20 3v5h-5 M12 8v4l3 2"],
    ["lab", "算法实验", "M9 3h6 M10 3v7l-6 9h16l-6-9V3 M7 15h10"],
    ["profile", "学习档案", "M4 20V4h16v16z M8 9h8 M8 13h8 M8 17h5"],
    ["exam", "课程考核", "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16l2 2 4-4"],
    ["settings", "设置", "M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2"]
  ];
  function icon(path) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(svg.namespaceURI, "path");
    p.setAttribute("d", path);
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    svg.append(p);
    return svg;
  }
  function toast(msg) {
    clearTimeout(toastTimer);
    $("toast").textContent = msg;
    $("toast").classList.add("show");
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3500);
  }
  function save() {
    state.activeCourse = active;
    if(!LearningState.put(key, state))toast("浏览器存储不可用，刷新可能丢失本地记录");
    refreshStatus();
  }
  function refreshStatus() {
    $("mode").textContent = account?account.role ==="teacher"?"教师账号": account.name+" · 学生": "访客学习";
    $("account").textContent = preview?"进入课堂": account?"退出 "+account.name: "登录";
    $("sync").textContent = state.pending.length?state.pending.length+" 条待同步": account?"同步记录": "本机记录";
  }
  // 同源请求携带 CSRF 凭据；失败由调用方处理，不吞掉服务端错误。
  async function request(path, data) {
    const options = {credentials: "same-origin", headers: {}};
    if(data !==undefined) {
      options.method = "POST";
      options.headers = {"Content-Type": "application/json", "X-Course-Request": "1", "X-Course-Csrf": account?.csrf || ""};
      options.body = JSON.stringify(data);
    }
    const rsp = await fetch(path, options);
    const result = await rsp.json().catch(() => ({error: "课堂服务暂不可用"}));
    if(!rsp.ok)throw Error(result.error || "请求失败");
    return result;
  }
  // 切换账号同时切换状态命名空间，避免混用访客与学生记录。
  function selectAccount(acc) {
    account = acc;
    key = acc?"ml-v4:student:"+acc.id: guestKey;
    state = LearningState.get(key);
    active = catalog.courses.some(c => c.id ===state.activeCourse && c.enabled)?state.activeCourse: "ml";
    $("course").value = active;
    updateCourseUI();
    refreshStatus();
  }
  // 按顺序提交待同步事件；账号切换后不再修改旧账号状态。
  async function sync() {
    if(!account || account.role !=="student" || syncing || !apiEnabled)return;
    syncing = true;
    const owner = account.id, ownerKey = key;
    let completedSync = false;
    try {
      while(state.pending.length && account?.id ===owner) {
        const event = state.pending[0];
        await request(event.kind ==="wrongbook"?"/api/wrongbook":event.kind ==="exposure"?"/api/exposure":"/api/attempt", event);
        if(account?.id !==owner || key !==ownerKey)return;
        state.pending.shift();
        save();
      }
      if(account?.id !==owner)return;
      const res = await request("/api/state");
      if(account?.id !==owner || key !==ownerKey)return;
      // 未提交事件仍保留；服务端结果合并后重新应用这一部分本地预测状态。
      const merged = {...LearningState.empty(), ...res};
      for(const ev of state.pending) {
        const q = byId.get(ev.question);
        if(!q)continue;
        if(ev.kind ==="wrongbook")LearningState.changeWrongbook(merged.wrongbook, q.id, ev.action);
        else if(ev.kind ==="exposure")LearningState.recordAttempt(merged, q.id, null, false, 4, true);
        else LearningState.recordAttempt(merged, q.id, ev.answer, Science.mark(q, ev.answer), ev.assistance, false);
      }
      for(const field of ["mastery","wrongbook","firstAttempts","exposures"])state[field] = merged[field];
      save();
      completedSync = true;
    } catch(err) {
      toast("同步未完成，记录保留在本机："+err.message);
    }
    finally {
      syncing = false;
      if(completedSync && account?.id ===owner && state.pending.length)setTimeout(sync, 0);
    }
  }
  function eventId() {
    return crypto.randomUUID?crypto.randomUUID(): Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, "0")).join("");
  }
  const inWrongbook = q => !!state.wrongbook[q.id]?.active;
  // 手动收录或移出错题独立于答题统计。
  function changeBook(q, action) {
    LearningState.changeWrongbook(state.wrongbook, q.id, action);
    if(account?.role ==="student")state.pending.push({kind: "wrongbook", event_id: eventId(), question: q.id, version: q.version, action});
    save();
    void sync();
    toast(action ==="add"?"已加入错题本": "已移出错题本");
  }
  // 累计掌握度和错题事件同步更新；首次与重答由提交标记区分。
  function record(q, value, ok, assistance = 0, retry = false, revealed = false) {
    retry = retry || !!state.mastery[q.id]?.attempts || !!state.exposures[q.id];
    LearningState.recordAttempt(state, q.id, value, ok, assistance, revealed);
    if(revealed) {
      if(account?.role ==="student")state.pending.push({kind:"exposure", event_id:eventId(), question:q.id, version:q.version});
      save();
      void sync();
      return;
    }
    assistance = state.mastery[q.id].lastAssistance;
    state.practiceLog = (state.practiceLog || []).concat({question: q.id, correct: ok, assistance, retry, ts: Date.now()}).slice(-2000);
    if(account?.role ==="student") {
      const id = eventId();
      state.pending.push({event_id: id, question: q.id, version: q.version, answer: value, assistance, retry});
    }
    save();
    void sync();
  }
  const resolved = q => !!state.mastery[q.id]?.correct;
  const completion = u => Curriculum.core(u).every(resolved);
  const course = () => catalog.courses.find(c => c.id ===active);
  // 章节与实验均具有独立链接，学习位置按账号保存在当前浏览器。
  const enabledChapters = () => course().chapters.filter(ch => ch.enabled);
  function currentChapter() {
    const chapters=enabledChapters();
    return chapters.find(ch=>ch.id===state.activeChapter)?.id ||
      chapters.find(ch=>ch.units.some(u=>!completion(u)))?.id || chapters[0]?.id || "01";
  }
  function rememberChapter(id) {
    if(enabledChapters().some(ch=>ch.id===id) && state.activeChapter!==id) {
      state.activeChapter=id;save();
    }
  }
  function jumpChapter(id) {
    const node=$("chapter-"+id);
    if(node)requestAnimationFrame(()=>node.scrollIntoView({block:"start",behavior:"instant"}));
  }
  function goto(page) {
    if(page==="learn" && course().enabled)page="learn/"+currentChapter();
    if(location.hash==="#"+page)render();else location.hash=page;
  }
  function openExperiment(id) {
    const entry=LabLessons.resolve(id);
    if(entry)goto("lab/"+entry.chapter+"/"+id);
  }
  function head(name, desc) {
    const d = el("div", "page-header"), box = el("div");
    box.append(el("h1", "", name));
    if(desc)box.append(el("p", "muted", desc));
    d.append(box);
    screen.append(d);
    return d;
  }
  function card(title) {
    const c = el("section", "card");
    if(title)c.append(el("h2", "", title));
    return c;
  }
  function bar(x) {
    const d = el("div", "progress-bar"), s = el("span");
    s.style.width = Math.min(100, Math.max(0, x))+"%";
    d.append(s);
    return d;
  }
  function stat(n, title) {
    const d = el("div", "stat");
    d.append(el("strong", "", n), el("span", "", title));
    return d;
  }
  function summary(c) {
    const qs = c.chapters.flatMap(ch => ch.units.flatMap(u => u.questions));
    const done = qs.filter(resolved).length;
    const due = qs.filter(inWrongbook).length;
    return {qs, done, due, pct: qs.length?Math.round(done/qs.length*100): 0};
  }
  const glyphs = {
    book: "M4 4h6a2 2 0 0 1 2 2v15a3 3 0 0 0-3-3H4z M20 4h-6a2 2 0 0 0-2 2v15a3 3 0 0 1 3-3h5z",
    layers: "M12 3 3 8l9 5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
    graph: "M3 20V4 M3 20h18 M6 16l5-4 4 2 6-8 M16 6h5v5",
    target: "M12 2a10 10 0 1 0 10 10 M12 7a5 5 0 1 0 5 5 M12 12l9-9 M16 3h5v5",
    distance: "M4 19V5h14 M4 19l14-14 M4 15h4v4 M17 5h3 M18.5 3.5v3",
    nodes: "M4 5h5v5H4z M16 14h5v5h-5z M7 10v7h9 M10 7h6v7",
    code: "M8 6 2 12l6 6 M16 6l6 6-6 6 M14 4l-4 16",
    test: "M9 3h6 M10 3v8l-6 9h16l-6-9V3 M8 16h8",
    check: "M5 12l5 5L20 7",
    forward: "M8 5l8 7-8 7",
    lock: "M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3",
    spark: "M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z",
    clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2"
  };
  function courseMark(id) {
    return icon(id ==="python"?glyphs.code: id ==="math"?glyphs.distance: glyphs.graph);
  }
  function updateCourseUI() {
    const c = course(), trigger = $("courseTrigger");
    if(!trigger || !c)return;
    trigger.replaceChildren();
    const mark = el("span", "course-mark");
    mark.append(courseMark(c.id));
    const label = el("span", "course-trigger-label");
    label.append(el("span", "course-trigger-name", c.title));
    trigger.append(mark, label, icon("M6 9l6 6 6-6"));
    $("courseMenu").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.course ===active)));
  }
  // 根据关卡布局绘制连线并更新各节点进度。
  function chapterTrail(ch, next) {
    const section = el("section", "trail-section "+(ch.id ==="02"?"chapter-two": "chapter-one"));
    section.id = "chapter-"+ch.id;
    section.dataset.chapter=ch.id;
    const count = ch.units.filter(completion).length, header = el("div", "trail-banner"), title = el("div");
    title.append(el("div", "trail-chapter", "第 "+Number(ch.id)+" 章"), el("h2", "", ch.title));
    header.append(title);
    const chapterProgress = el("div", "chapter-progress");
    chapterProgress.append(el("strong", "", count+"/"+ch.units.length), el("span", "", "关卡完成"));
    const labLink=button("关联实验",()=>goto("lab/"+ch.id),"chapter-lab-link");
    if(LabLessons.forChapter(ch.id).length)header.append(labLink);
    header.append(chapterProgress);
    section.append(header);
    const map = el("div", "trail-map");
    const offset = [29, 43, 61, 73, 61, 43, 29, 43], icons = ["book", "layers", "graph", "target", "distance", "nodes", "code", "test"];
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 1000 "+ch.units.length*110);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("trail-line");
    for(let i = 1; i<ch.units.length; i++) {
      const path = document.createElementNS(svg.namespaceURI, "path"), x1 = offset[(i-1)%8]*10, x2 = offset[i%8]*10, y1 = (i-1)*110+55, y2 = i*110+55;
      path.setAttribute("d", "M"+x1+" "+y1+" C"+x1+" "+(y1+55)+" "+x2+" "+(y2-55)+" "+x2+" "+y2);
      if(completion(ch.units[i-1]))path.classList.add("done");
      svg.append(path);
    }
    map.append(svg);
    ch.units.forEach((u, i) => {
      const core = Curriculum.core(u), solved = core.filter(resolved).length, done = completion(u), current = u ===next, pos = offset[i%8];
      const row = el("div", "trail-row");
      row.style.setProperty("--station-x", pos+"%");
      const node = button("", () => lesson(u), "trail-node "+(done?"completed": current?"current": "upcoming")+(pos>=50?" label-left": " label-right"));
      node.setAttribute("aria-label", u.title+" · "+(done?"已完成，重新练习": current?"继续学习": "预习")+" · "+solved+"/"+core.length);
      const face = el("span", "node-face");
      face.append(icon(done?glyphs.check: glyphs[icons[i%8]]));
      const ring = el("span", "node-ring");
      ring.style.setProperty("--mastery", solved/core.length*100+"%");
      const label = el("span", "node-label");
      label.append(el("span", "node-title", u.title), el("span", "node-status", done?"已完成": current?"开始学习  ·  "+solved+"/"+core.length: "第 "+(i+1)+" 关 · "+core.length+" 题"));
      node.append(ring, face, label);
      row.append(node);
      map.append(row);
    });
    section.append(map);
    return section;
  }
  function closeRail() {
    document.body.classList.remove("rail-open");
    $("railShade").hidden = true;
    $("railToggle").setAttribute("aria-expanded", "false");
  }
  function toggleRail() {
    if(matchMedia("(max-width:960px)").matches) {
      $("sidebar").classList.remove("open");
      $("shade").hidden = true;
      const open = document.body.classList.toggle("rail-open");
      $("railShade").hidden = !open;
      $("railToggle").setAttribute("aria-expanded", String(open));
    } else {
      preferences.rightCollapsed = !preferences.rightCollapsed;
      applyPreferences();
      $("railToggle").setAttribute("aria-expanded", String(!preferences.rightCollapsed));
    }
  }
  // 学习地图和右侧概览共用当前课程的进度。
  function learn(requestedChapter) {
    const c = course();
    if(!c.enabled) {
      head(c.title);
      const empty = el("section", "course-empty"), mark = el("div", "empty-mark");
      mark.append(courseMark(c.id));
      empty.append(mark, el("h2", "", "课程尚未开放"), el("p", "muted", "发布课程后即可开始学习。"), button("返回机器学习", () => {
        active = "ml";
        $("course").value = active;
        save();
        updateCourseUI();
        render();
      }, "primary"));
      screen.append(empty);
      return;
    }
    document.body.classList.add("learn-page");
    $("railToggle").setAttribute("aria-expanded", String(!matchMedia("(max-width:960px)").matches && !preferences.rightCollapsed));
    const chosen=enabledChapters().some(ch=>ch.id===requestedChapter)?requestedChapter:currentChapter();
    const localUnits = c.chapters.filter(ch => ch.enabled).flatMap(ch => ch.units),
      next = localUnits.find(u => u.questions[0].chapter===chosen && !completion(u)) || localUnits.find(u => !completion(u)),
      sum = summary(c),
      completed = localUnits.filter(completion).length;
    const grid = el("div", "learning-layout"), feed = el("div", "learning-feed"), rail = el("aside", "learning-rail");
    rail.id = "learningRail";
    rail.setAttribute("aria-label", "学习侧栏");
    const railHead = el("div", "rail-heading"), railButton = button("", toggleRail, "icon-btn rail-collapse");
    railButton.append(icon("M9 5l7 7-7 7 M19 5v14"));
    railButton.setAttribute("aria-label", "收起或展开学习侧栏");
    railHead.append(el("strong", "", "学习概览"), railButton);
    rail.append(railHead);
    const railBody = el("div", "rail-body");
    rail.append(railBody);
    const mini = el("div", "rail-mini");
    for(const [label, path, fn] of [["继续学习", glyphs.book, () => next?lesson(next): goto("practice")], ["学习档案", glyphs.graph, () => goto("profile")], ["错题复习", glyphs.clock, () => goto("practice")], ["算法实验", glyphs.test, () => goto("lab")]]) {
      const b = button("", fn, "icon-btn");
      b.title = label;
      b.setAttribute("aria-label", label);
      b.append(icon(path));
      mini.append(b);
    }
    mini.append(el("b", "", Math.round(completed/localUnits.length*100)+"%"));
    rail.append(mini);
    const feedHeader = el("div", "feed-heading");
    feedHeader.append(el("h1", "", "学习地图"), el("span", "feed-count", completed+" / "+localUnits.length+" 关"));
    const chapterSelector=el("select","chapter-select");
    chapterSelector.setAttribute("aria-label","跳转课程章节");
    for(const ch of enabledChapters()){const opt=el("option","","第 "+Number(ch.id)+" 章 · "+ch.title);opt.value=ch.id;chapterSelector.append(opt);}
    rememberChapter(chosen);chapterSelector.value=chosen;
    chapterSelector.onchange=()=>goto("learn/"+chapterSelector.value);
    const jump=el("div","chapter-jump");jump.append(chapterSelector);
    if(next){const target=next.questions[0].chapter;jump.append(button("继续第 "+Number(target)+" 章",()=>{rememberChapter(target);lesson(next);},"primary"));}
    feed.append(feedHeader,jump);
    for(const ch of c.chapters.filter(ch => ch.enabled))feed.append(chapterTrail(ch, next));
    const upcoming = el("details", "upcoming-courses"), upcomingHead = el("summary", "", "后续课程章节");
    upcoming.append(upcomingHead);
    c.chapters.filter(ch => !ch.enabled).forEach(ch => {
      const row = el("div", "locked-row");
      row.append(icon(glyphs.lock), el("b", "", (Number(ch.id))+" · "+ch.title), el("span", "small", "待开放"));
      upcoming.append(row);
    });
    feed.append(upcoming);
    const progress = card("学习进度"), count = el("div", "progress-count");
    count.append(el("strong", "", Math.round(completed/localUnits.length*100)+"%"), el("span", "muted", completed+"/"+localUnits.length+" 关已通过"));
    progress.append(count, bar(completed/localUnits.length*100));
    const statRow = el("div", "rail-stat");
    statRow.append(stat(sum.done, "已答对"), stat(sum.due, "错题本"));
    progress.append(statRow, button("查看学习档案", () => goto("profile"), "wide secondary"));
    railBody.append(progress);
    const review = card("错题与复习");
    review.append(el("p", "muted", sum.due?sum.due+" 道已收录": "错题本暂无题目"), button("进入复习", () => goto("practice"), "wide secondary"));
    railBody.append(review);
    const experiment = el("section", "rail-experiment"), expIcon = el("span", "exp-icon");
    expIcon.append(icon(glyphs.test));
    const expText = el("div");
    expText.append(el("strong", "", "动手实验"));
    experiment.append(expIcon, expText, button("", () => goto("lab"), "icon-arrow"));
    experiment.lastChild.append(icon(glyphs.forward));
    experiment.lastChild.setAttribute("aria-label", "打开算法实验");
    railBody.append(experiment);
    grid.append(feed, rail);
    screen.append(grid);
    if(chosen!=="01" || requestedChapter)jumpChapter(chosen);
  }
  // 先建立概念和例子，再开始短练习；实验入口直接打开相关实验。
  function lesson(unit) {
    const chapter=unit.questions[0].chapter;
    rememberChapter(chapter);
    history.replaceState(null,"","#learn/"+chapter);
    cleanup();
    closeRail();
    document.body.classList.remove("learn-page");
    document.body.classList.add("lesson-mode");
    screen.replaceChildren();
    window.scrollTo(0, 0);
    const layout = el("article", "lesson-intro"), main = el("div", "lesson-main"), visual = el("aside", "lesson-example");
    const back = button("← 学习地图", () => goto("learn"), "quiet");
    main.append(back, el("span", "lesson-kicker", "第 "+Number(unit.questions[0].chapter)+" 章 · "+unit.topic), el("h1", "", unit.title), el("p", "lesson-concept", unit.lesson));
    visual.append(el("h2", "", "例子"), el("p", "", Curriculum.example(unit)));
    const core = Curriculum.core(unit), extra = Curriculum.extra(unit);
    const begin = button((state.drafts?.[unit.id]?"继续练习":"开始练习")+" · "+core.length+" 题", () => start(unit), "primary lesson-start");
    if(unit.id ==="ml-01-07") {
      const output = el("pre", "notebook-output", "尚未执行");
      let x, restarted = false;
      begin.disabled = !completion(unit) && !state.drafts?.[unit.id];
      const run = () => {
        output.textContent = x ===undefined?"NameError: x 未定义":"输出 "+(2*x+1);
        if(restarted && x !== undefined) { begin.disabled = false; output.textContent += " · 复现成功"; }
      };
      visual.append(el("p", "small", "重启模拟内核，再依次运行两个单元得到输出。"));
      visual.append(el("code", "", "In [1]: x = 4"), button("运行单元 1", () => { x = 4; output.textContent = "变量 x = 4"; }, "secondary"),
        el("code", "", "In [2]: print(2*x+1)"), button("运行单元 2", run, "secondary"),
        button("重启模拟内核", () => { x = undefined; restarted = true; output.textContent = "内核已重启"; }, "quiet"), output,
        el("p", "small", "此处演示变量依赖与执行顺序。"));
    }
    const related=LabLessons.related(unit).map(LabLessons.resolve).filter(Boolean);
    related.forEach((experiment,i)=>{
      visual.append(el("p","small","第 "+Number(experiment.chapter)+" 章 · "+experiment.title),
        button(i===0?"打开关联实验 ↗":"打开 "+experiment.title+" ↗",()=>openExperiment(experiment.id),"secondary"));
    });
    main.append(begin,
      button("拓展练习 · "+extra.length+" 题", () => start(unit, extra), "secondary lesson-extra"));
    layout.append(main, visual);
    screen.append(layout);
  }
  // 以关卡或题目集合为草稿标识，退出后可恢复未完成练习。
  function start(unit, subset) {
    if(byUnit.has(unit.id))rememberChapter(unit.questions[0].chapter);
    cleanup();
    closeRail();
    document.body.classList.remove("learn-page");
    document.body.classList.add("lesson-mode");
    screen.replaceChildren();
    window.scrollTo(0, 0);
    $("breadcrumb").textContent = unit.title;
    const qs = subset || Curriculum.core(unit), draftId = subset ? "practice:"+qs.map(q => q.id).join(",") : unit.id;
    state.drafts = state.drafts || {};
    Quiz.mount(screen, unit, qs, {
      el,
      button,
      record,
      wasExposed: q => !!state.exposures[q.id],
      inWrongbook,
      changeBook,
      draft: state.drafts[draftId],
      saveDraft: d => {
        state.drafts[draftId] = d;
        save();
      },
      clearDraft: () => {
        delete state.drafts[draftId];
        save();
      },
      context: q => byUnit.get(q.unit) || unit,
      classStats: apiEnabled && account?.role ==="student" ? q => request("/api/question-stats?id="+encodeURIComponent(q.id)) : null,
      finish: (done, correct, total, assisted, first) => {
        if(!done) {
          render();
          return;
        }
        screen.replaceChildren();
        const passed = !subset && completion(unit), c = el("section", "lesson-result"+(passed?" passed":"")), mark = el("div", "result-mark");
        mark.append(icon(passed?glyphs.check:glyphs.book));
        if(passed || subset && correct ===total)delete state.drafts[draftId];
        save();
        c.append(mark, el("h2", "", subset?"本轮复习结束":passed?"关卡已通过":"本轮结束 · 尚未通过"),
          el("p", "muted", unit.title), el("h1", "", correct+" / "+total+" 道本轮答对"),
          el("p", "muted", "本轮首次独立答对 "+first+" / "+total+" · 重答属于练习"),
          bar(correct/total*100));
        if(assisted)c.append(el("p", "muted", assisted+" 道使用提示或查看答案"));
        if(!subset && !passed)c.append(el("p", "", "核心题全部答对即可通过，未答对的题可以继续订正。"),
          button("继续订正", () => start(unit), "primary wide"));
        if(passed){
          const all=enabledChapters().flatMap(ch=>ch.units), following=all[all.indexOf(unit)+1];
          if(following)c.append(button("下一关 · "+following.title,()=>lesson(following),"primary wide"));
          c.append(button("拓展练习 · "+Curriculum.extra(unit).length+" 题", () => start(unit, Curriculum.extra(unit)), "secondary wide"));
        }
        c.append(button("返回学习路径", () => goto("learn"), "primary wide"), button("查看错题本", () => goto("practice"), "secondary wide"));
        screen.append(c);
      }
    });
  }
  function displayAnswer(q, value) {
    if(q.type ==="s")return q.options[value] || String(value);
    if(q.type ==="m" || q.type ==="o")return value.map(i => q.options[i]).join("、");
    if(q.type ==="p")return value.join("、");
    return String(value);
  }
  // 错题本支持按订正状态筛选、搜索和批量复习。
  function practice() {
    head("错题本");
    const qs = summary(course()).qs, types = {s: "单选题", m: "多选题", n: "计算题", f: "填空题", o: "排序题", p: "配对题"};
    const box = card(),
      header = el("div", "wrongbook-head"),
      numbers = el("div", "wrongbook-count"),
      list = el("div", "wrongbook-list"),
      filters = el("div", "wrongbook-filters");
    let filter = "all";
    const batch = button("开始复习", () => {
      const items = visible().slice(0, 4);
      if(items.length)start({title: "错题复习"}, items);
    }, "primary");
    header.append(numbers, batch);
    const entries = () => qs.filter(inWrongbook).sort((a, b) => Number(!!state.mastery[a.id]?.lastCorrect)-Number(!!state.mastery[b.id]?.lastCorrect) || (state.mastery[a.id]?.last || 0)-(state.mastery[b.id]?.last || 0));
    const visible = () => entries().filter(q => filter ==="all" || filter ==="fixed" && state.mastery[q.id]?.lastCorrect || filter ==="pending" && !state.mastery[q.id]?.lastCorrect || filter ==="manual" && state.wrongbook[q.id].manual);
    const filterButtons = [["all", "全部"], ["pending", "待巩固"], ["fixed", "已订正"], ["manual", "手动添加"]].map(([key, label]) => {
      const b = button(label, () => {
        filter = key;
        refresh();
      }, "tab");
      b.dataset.filter = key;
      filters.append(b);
      return b;
    });
    box.append(header, filters, list);
    screen.append(box);
    const picker = el("details", "card wrongbook-picker");
    picker.append(el("summary", "", "手动添加题目"));
    const search = el("input", "text-input");
    search.type = "search";
    search.placeholder = "搜索题干或知识点";
    search.setAttribute("aria-label", "搜索课程题目");
    const candidates = el("div", "wrongbook-candidates");
    picker.append(search, candidates);
    screen.append(picker);
    const renderCandidates = () => {
      const query = search.value.trim().toLowerCase();
      candidates.replaceChildren();
      const found = qs.filter(q => !inWrongbook(q) && (!query || (q.prompt+" "+(byUnit.get(q.unit)?.title || "")).toLowerCase().includes(query))).slice(0, 12);
      for(const q of found) {
        const r = el("div", "wrongbook-candidate");
        r.append(el("span", "", q.prompt), button("添加", () => {
          changeBook(q, "add");
          refresh();
        }, "secondary"));
        candidates.append(r);
      }
      if(!found.length)candidates.append(el("p", "muted small", "没有匹配的未收录题目"));
    };
    search.addEventListener("input", renderCandidates);
    function refresh() {
      const all = entries(), shown = visible();
      numbers.replaceChildren(el("strong", "", String(all.length)), el("span", "", " 道已收录"));
      batch.disabled = !shown.length;
      filterButtons.forEach(b => {
        b.classList.toggle("active", b.dataset.filter ===filter);
        b.setAttribute("aria-pressed", String(b.dataset.filter ===filter));
      });
      list.replaceChildren();
      if(!shown.length)list.append(el("p", "muted wrongbook-empty", all.length?"该分类暂无题目": "答错的题目会自动收录，也可手动添加。"));
      shown.forEach(q => {
        const entry = state.wrongbook[q.id],
          corrected = !!state.mastery[q.id]?.lastCorrect,
          row = el("article", "wrongbook-item"),
          main = el("div", "wrongbook-info"),
          meta = el("div", "wrongbook-meta");
        meta.append(el("span", "pill "+(corrected?"green": entry.wrongCount?"wrongbook-red": "gold"), corrected?"已订正": entry.wrongCount?"待巩固": "手动添加"), el("span", "small muted", types[q.type] || ""), el("span", "small muted", "答错 "+entry.wrongCount+" 次"));
        main.append(meta, el("strong", "wrongbook-prompt", q.prompt), el("span", "small muted", byUnit.get(q.unit)?.title || ""));
        if(entry.lastValue != null)main.append(el("span", "small wrongbook-answer", "最近错误作答："+displayAnswer(q, entry.lastValue)));
        const actions = el("div", "wrongbook-actions");
        const normalActions = () => {
          actions.replaceChildren(button("复习原题", () => start({title: "错题复习"}, [q]), "secondary"), button("同知识点", () => { const related = Curriculum.transfer(byUnit.get(q.unit), q); if(related)start({title: "同知识点练习"}, [related]); }, "secondary"), button("移出", confirmRemoval, "quiet wrongbook-remove"));
        };
        function confirmRemoval() {
          actions.replaceChildren(button("确认移出", () => {
            changeBook(q, "remove");
            refresh();
          }, "secondary wrongbook-remove"), button("取消", normalActions, "quiet"));
          actions.firstChild.focus();
        }
        normalActions();
        row.append(main, actions);
        list.append(row);
      });
      renderCandidates();
    }
    refresh();
  }
  // 统计当前课程数据，导出内容仅包含当前用户的学习记录。
  function profile() {
    head("我的学习记录");
    const c = course(),
      sum = summary(c),
      m = sum.qs.map(q => state.mastery[q.id]).filter(Boolean),
      attempts = m.reduce((s, v) => s+v.attempts, 0),
      correct = m.reduce((s, v) => s+v.correct, 0),
      box = card(c.title),
      stats = el("div", "stat-grid");
    stats.append(stat(c.chapters.flatMap(ch => ch.units).filter(completion).length+"/"+c.chapters.flatMap(ch => ch.units).length, "关卡已通过"), stat(attempts, "累计提交"), stat(attempts?Math.round(correct/attempts*100)+"%": "—", "练习正确率"), stat(sum.due, "错题本"));
    const first = sum.qs.map(q => state.firstAttempts[q.id]).filter(Boolean);
    if(first.length)stats.append(stat(first.filter(v => v.correct && v.assistance ===0).length+"/"+first.length, "首次独立答对（新版记录）"));
    box.append(stats);
    screen.append(box);
    const detail = card("章节进度");
    c.chapters.filter(ch => ch.enabled).forEach(ch => {
      const qs = ch.units.flatMap(u => u.questions), n = qs.filter(resolved).length;
      detail.append(el("h3", "", ch.title), el("p", "muted small", n+"/"+qs.length+" 已答对"), bar(qs.length?100*n/qs.length: 0));
    });
    detail.style.marginTop = "16px";
    screen.append(detail);
    detail.append(button("导出个人学习记录", () => {
      const blob = new Blob([JSON.stringify( {
        course: c.id,
        mastery: Object.fromEntries(sum.qs.filter(q => state.mastery[q.id]).map(q => [q.id, state.mastery[q.id]])),
        wrongbook: Object.fromEntries(sum.qs.filter(inWrongbook).map(q => [q.id, state.wrongbook[q.id]])),
        firstAttempts: state.firstAttempts,
        exposures: state.exposures
      }, null, 2)], {type: "application/json"});
      const a = el("a");
      a.href = URL.createObjectURL(blob);
      a.download = "学习记录.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, "secondary"));
  }
  function settings() {
    head("学习设置");
    const box = card("界面"), rows = [["collapsed", "收起导航侧栏"], ["rightCollapsed", "收起学习侧栏"], ["motion", "按键弹性动画"], ["large", "大字体"]];
    for(const [id, label] of rows) {
      const row = el("label", "setting-row"), toggle = el("input");
      toggle.type = "checkbox";
      toggle.checked = !!preferences[id];
      toggle.className = "switch";
      toggle.onchange = () => {
        preferences[id] = toggle.checked;
        applyPreferences();
      };
      row.append(el("strong", "", label), toggle);
      box.append(row);
    }
    const data = card("学习数据");
    data.append(button("恢复默认界面", () => {
      Object.assign(preferences, {collapsed: false, rightCollapsed: false, labCollapsed: false, motion: true, large: false});
      applyPreferences();
      render();
    }, "secondary"),
    button("清除本机学习记录（保留错题本）", () => {
      if(account)return toast("请先退出账号");
      if(confirm("清除本机访客练习记录？错题本将保留，此操作不可撤销。")) {
        const kept = state.wrongbook;
        state = LearningState.empty();
        state.wrongbook = kept;
        save();
        render();
      }
    }, "danger"));
    const status = card("账号");
    status.append(el("p", "", preview?"公开体验 · 记录仅保存在本浏览器": account?account.name+" · "+account.id: "未登录"));
    if(!preview)status.append(button(account?"退出登录": "课堂登录", () => $("account").click(), "secondary"));
    screen.append(box, data, status);
  }
  // 已验收的讲解和参数实验分别挂载，切换时释放播放器及监听器。
  function mountBackprop(container){
    const controls=el("div","experiment-nav-tabs"), content=el("section","backprop-view");
    const animation=button("讲解动画",()=>show("animation"),"tab active"),
      parameters=button("参数实验",()=>show("parameters"),"tab");
    const full=el("a","quiet","独立播放器");
    full.href="core/motion-sample/index.html";
    controls.append(animation,parameters,full);container.append(controls,content);
    let dispose=null;
    function show(mode){
      if(dispose)dispose();
      content.replaceChildren();
      for(const [b,id] of [[animation,"animation"],[parameters,"parameters"]]){
        b.classList.toggle("active",id===mode);b.setAttribute("aria-pressed",String(id===mode));
      }
      if(mode==="parameters"){
        dispose=LabLessons.mount(content,"backprop",{el,button,motion:preferences.motion});
        return;
      }
      const frame=el("iframe","backprop-frame");
      frame.title="反向传播中文讲解动画";
      frame.src="core/motion-sample/index.html?embed=1";
      frame.allow="autoplay; fullscreen";frame.allowFullscreen=true;
      frame.style.cssText="display:block;width:100%;height:740px;border:0;border-radius:14px;";
      const resize=e=>{
        if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=="ml-lesson-height")return;
        const height=Number(e.data.height);
        if(Number.isFinite(height)&&height>=220&&height<=2200)frame.style.height=Math.ceil(height)+"px";
      };
      window.addEventListener("message",resize);
      content.append(frame);
      dispose=()=>{window.removeEventListener("message",resize);frame.remove();};
    }
    show("animation");
    return ()=>{if(dispose)dispose();controls.remove();content.remove();};
  }
  // 切换路由前释放实验计时器、监听器及三维资源。
  function cleanup() {
    if(labCleanup) {
      labCleanup();
      labCleanup = null;
    }
  }
  // 根据 URL 片段路由渲染，不依赖服务端路由。
  function render() {
    cleanup();
    closeRail();
    document.body.classList.remove("lesson-mode", "learn-page");
    screen.replaceChildren();
    $("sidebar").classList.remove("open");
    $("shade").hidden = true;
    updateCourseUI();
    $("menu").setAttribute("aria-expanded", String(!preferences.collapsed));
    const [page="learn",chapter,experiment]=location.hash.slice(1).split("/").filter(Boolean);
    if(page!=="learn")window.scrollTo(0,0);
    const item = navItems.find(i => i[0] ===page);
    nav.querySelectorAll("a").forEach(a => a.classList.toggle("active", a.hash ==="#"+page));
    $("breadcrumb").textContent = item?.[1] || "学习路径";
    if(page ==="practice")practice(); else if(page ==="profile")profile(); else if(page ==="settings")settings(); else if(page ==="exam")Exam.mount(screen, {el, button, card, request, account, preview, openLogin, toast}); else if(page ==="lab") {
      const requested=LabLessons.resolve(experiment), selectedChapter=requested?.chapter ||
        (enabledChapters().some(ch=>ch.id===chapter)?chapter:currentChapter());
      const list=LabLessons.forChapter(selectedChapter);
      const selected=requested || list[0];
      const navigation=el("section","experiment-nav"+(selected&&!selected.legacy?" film-nav":""));
      const chooser=el("div","experiment-nav-head"), select=el("select","chapter-select");
      select.setAttribute("aria-label","实验所属章节");
      for(const ch of enabledChapters()){const o=el("option","","第 "+Number(ch.id)+" 章 · "+ch.title);o.value=ch.id;select.append(o);}
      select.value=selectedChapter;select.onchange=()=>goto("lab/"+select.value);
      chooser.append(select,button("返回本章学习",()=>goto("learn/"+selectedChapter),"secondary"));
      const tabs=el("div","experiment-nav-tabs");
      list.forEach(e=>{const b=button(e.title,()=>openExperiment(e.id),"tab"+(selected?.id===e.id?" active":""));b.setAttribute("aria-pressed",String(selected?.id===e.id));tabs.append(b);});
      navigation.append(chooser,tabs);
      const related=enabledChapters().flatMap(ch=>ch.units).filter(u=>LabLessons.related(u).includes(selected?.id));
      if(related.length) {
        const context=el("div","experiment-context");context.append(el("span","small","相关关卡"));
        related.forEach(u=>context.append(button("第 "+Number(u.questions[0].chapter)+" 章 · "+u.title,()=>lesson(u),"quiet")));
        navigation.append(context);
      }
      screen.append(navigation);
      if(!selected){head("本章暂无实验");return;}
      if(selected.id==="backprop"){
        labCleanup=mountBackprop(screen);
        return;
      }
      if(!selected.legacy){
        labCleanup=LabLessons.mount(screen,selected.id,{el,button,motion:preferences.motion});
        return;
      }
      labCleanup = Lab.mount(screen, {
        el,
        initialView:selected.id,
        hideTabs:true,
        button,
        card,
        panelPreference: () => preferences.labCollapsed,
        savePanelPreference: collapsed => {
          preferences.labCollapsed = collapsed;
          applyPreferences();
        }
      });
    } else learn(chapter);
  }
  function openLogin() {
    if(!apiEnabled) {
      location.href="https://ml-learning-classroom-demo.lovesky514514.workers.dev/"+location.hash;
      return;
    }
    $("authError").textContent = "";
    $("authDialog").showModal();
  }
  $("loginForm").addEventListener("change", e => {
    if(e.target.name ==="role")$("idLabel").textContent = e.target.value ==="teacher"?"教师编号":"学号";
  });
  $("cancelLogin").onclick = () => $("authDialog").close();
  // 正式部署的登录、退出与恢复会话；公开体验不发送账号请求。
  $("loginForm").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), submit = e.target.querySelector('[type="submit"]');
    if(submit.disabled)return;
    submit.disabled = true;
    $("authError").textContent = "";
    try {
      const r = await request("/api/login", {role:f.get("role"), id:f.get("id"), name:f.get("name")});
      if(r.account.role ==="teacher") {
        location.href = "/teacher.html";
        return;
      }
      selectAccount(r.account);
      $("authDialog").close();
      e.target.reset();
      $("idLabel").textContent = "学号";
      await sync();
      render();
    } catch(e) {
      $("authError").textContent = e.message;
    } finally { submit.disabled = false; }
  };
  $("account").onclick = preview?() => {location.href="https://ml-learning-classroom-demo.lovesky514514.workers.dev/"+location.hash;}: async() => {
    if(!account)return openLogin();
    try {
      if(syncing) { toast("正在同步，请稍后退出"); return; }
      await sync();
      if(state.pending.length&&!confirm("仍有待同步记录。退出后将在此设备下次登录时继续同步，是否退出？"))return;
      await request("/api/logout", {});
      selectAccount(null);
      render();
    } catch(e) {
      toast(e.message);
    }
  };
  $("sync").onclick = preview?() => goto("profile"): () => {
    if(account)sync(); else goto("profile");
  };
  $("menu").onclick = () => {
    if(matchMedia("(max-width:680px)").matches) {
      closeRail();
      const open = $("sidebar").classList.toggle("open");
      $("shade").hidden = !open;
      $("menu").setAttribute("aria-expanded", String(open));
    } else {
      preferences.collapsed = !preferences.collapsed;
      applyPreferences();
    }
  };
  $("shade").onclick = () => {
    $("sidebar").classList.remove("open");
    $("shade").hidden = true;
  };
  // 课程选择器允许预览尚未开放的课程。
  catalog.courses.forEach(c => {
    const option = el("option", "", c.title);
    option.value = c.id;
    $("course").append(option);
    const item = button("", () => {
      active = c.id;
      $("course").value = active;
      save();
      updateCourseUI();
      closeCourses();
      goto("learn");
    }, "course-choice");
    item.dataset.course = c.id;
    item.disabled = !c.enabled;
    option.disabled = !c.enabled;
    item.setAttribute("aria-pressed", "false");
    const mark = el("span", "course-mark "+c.id);
    mark.append(courseMark(c.id));
    const label = el("span", "course-choice-label");
    label.append(el("strong", "", c.title), el("small", "", c.enabled?"已开放 · "+c.chapters.filter(ch => ch.enabled).length+" 个章节": "待开放"));
    item.append(mark, label);
    $("courseMenu").append(item);
  });
  function closeCourses() {
    $("courseMenu").hidden = true;
    $("courseTrigger").setAttribute("aria-expanded", "false");
  }
  $("courseTrigger").onclick = () => {
    const opened = $("courseMenu").hidden;
    $("courseMenu").hidden = !opened;
    $("courseTrigger").setAttribute("aria-expanded", String(opened));
  };
  document.addEventListener("click", e => {
    if(!e.target.closest(".course-switcher"))closeCourses();
  });
  $("railToggle").onclick = toggleRail;
  $("railShade").onclick = closeRail;
  document.addEventListener("keydown", e => {
    if(e.key ==="Escape") {
      closeCourses();
      closeRail();
    }
  });
  active = catalog.courses.some(c => c.id ===state.activeCourse && c.enabled)?state.activeCourse: "ml";
  $("course").value = active;
  updateCourseUI();
  $("course").onchange = () => {
    active = $("course").value;
    save();
    updateCourseUI();
    goto("learn");
  };
  navItems.forEach(([id, label, path]) => {
    const a = el("a", "nav-link");
    a.href = "#"+id;
    a.title = label;
    a.setAttribute("aria-label", label);
    a.append(icon(path), el("span", "", label));
    nav.append(a);
  });
  window.addEventListener("hashchange", render);
  window.addEventListener("online", sync);
  // 访客不上传记录；登录后仅同步当前账号自己的队列。
  refreshStatus();
  render();
  if(apiEnabled)request("/api/session").then(async res => {
    if(res.account?.role ==="teacher") {
      location.href = "/teacher.html";
      return;
    }
    if(res.account) {
      selectAccount(res.account);
      await sync();
      render();
    }
  }).catch(() => toast("本地离线模式"));
})();

