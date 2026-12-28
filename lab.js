(function() {
  "use strict";
  const names = {fit: "散点与拟合", surface: "代价曲面", train: "梯度下降", plane: "多特征回归", lift: "非线性特征升维", projection: "多维数据投影"};
  const chartTitles = {fit: "观测点与预测线", surface: "参数空间", train: "训练代价轨迹", plane: "预测平面与残差", lift: "升维前后", projection: "特征投影"};
  const palette = {blue: "#3989c6", teal: "#0e8e88", orange: "#d9962d", red: "#c45a61"};
  const three = id => ["surface", "plane", "lift"].includes(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 实验页面统一管理模型、场景、引导和侧栏的生命周期。
  function mount(container, {el, button, card, panelPreference = () => false, savePanelPreference = () => {}, initialView, hideTabs=false}) {
    let view = "fit",
      mode = "free",
      understood = false,
      stepIndex = 0,
      playing = false,
      finished = false,
      disposed = false,
      token = 0,
      timer = null,
      training = null,
      animation = null,
      scene = null,
      observer = null,
      drag = null,
      ctx = null,
      W = 0,
      H = 0,
      plot = null,
      axes = null;
    let model,
      controls = {},
      host,
      stats,
      notice,
      barArea,
      legend,
      modeText,
      modeActions,
      chartHead,
      parameterFields,
      actionArea,
      diagnostic,
      activeKnowledge = 0,
      knowledgeReadout,
      axisError = "",
      panelPane = "params";
    // 固定生成四维投影数据及 PCA 结果，切换实验时可重复观察。
    const spotlight = Spotlight.create(),
      pcaData = Array.from({length: 75}, (_, i) => {
      const c = i%3, u = Math.sin(i*3.5), v = Math.cos(i*1.87);
      return {cls: c, x: [c*1.7+u, v+c*.4, u-v+c*.5, Math.sin(i*.6)+c*1.2]};
    }),
      pca = Science.pca2(pcaData.map(p => p.x));
    const rings = Array.from({length: 60}, (_, i) => {
      const cls = Number(i>=30), a = i%30*Math.PI*2/30, r = (cls?2.3: .95)+Math.sin(i*2.7)*.12;
      return [r*Math.cos(a), r*Math.sin(a), cls];
    });
    const narrow = matchMedia("(max-width:1000px)");
    let panelCollapsed = panelPreference(), drawerOpen = false;
    container.classList.add("lab-workspace");
    const title = el("div", "lab-head"), mobileToggle = button("跳至参数", togglePanel, "secondary lab-mobile-toggle");
    title.append(el("h1", "", "算法实验室"), mobileToggle);
    container.append(title);
    const tabs = el("div", "lab-tabs"),
      modeBar = el("section", "lab-mode-bar"),
      grid = el("div", "lab-grid"),
      chartCard = card(),
      side = el("aside", "lab-side"),
      controlCard = card(),
      knowledgeCard = card();
    side.id = "labPanel";
    side.setAttribute("aria-label", "实验参数侧栏");
    const panelHead = el("div", "lab-panel-heading"),
      panelBody = el("div", "lab-panel-body"),
      panelTabs = el("div", "lab-panel-tabs"),
      panelToggle = button("", togglePanel, "icon-btn lab-panel-toggle"),
      panelTitle = el("strong", "", "操作参数"),
      mini = el("span", "lab-panel-mini", "参数"),
      shade = el("div", "lab-panel-shade");
    // 右栏独立于图表；切换实验时只替换栏内内容。
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", "M4 5h16v14H4z M14 5v14 M7 9h4 M7 13h4");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    panelToggle.append(svg);
    for(const b of [mobileToggle, panelToggle])b.setAttribute("aria-controls", "labPanel");
    panelHead.append(panelTitle, panelToggle);
    controlCard.classList.add("lab-controls");
    knowledgeCard.classList.add("lab-knowledge");
    panelBody.append(controlCard, knowledgeCard);
    side.append(panelHead, panelTabs, panelBody, mini);
    grid.append(chartCard);
    if(hideTabs)tabs.hidden=true;
    container.append(tabs, modeBar, grid, shade, side);
    shade.hidden = true;
    shade.onclick = () => {
      drawerOpen = false;
      refreshPanel();
      mobileToggle.focus();
    };
    function guideNeedsPanel() {
      if(mode !=="guide")return false;
      const target = scripts()[stepIndex]?.target, node = controls[target]?.input || controls[target];
      return !!node && side.contains(node);
    }
    for(const [key, label] of [["params", "参数"], ["actions", "操作"], ["knowledge", "知识卡片"]]) {
      const b = button(label, () => {
        panelPane = key;
        refreshPanelLayout();
      }, "secondary");
      b.dataset.pane = key;
      panelTabs.append(b);
    }
    // 桌面按有效高度决定完整或分页布局，窄屏保留自然滚动。
    function refreshPanelLayout() {
      if(!parameterFields || side.hidden || panelBody.hidden) {
        panelTabs.hidden = true;
        return;
      }
      const mobile = narrow.matches, available = side.clientHeight-panelHead.offsetHeight;
      // 内容较多时切换分页，而非将操作控件裁剪或设置桌面滚动条。
      const min = {fit: 610, surface: 610, train: 680, plane: 790, lift: 610, projection: 610}[view];
      const split = available<(view ==="plane"?450: 330), layout = mobile?"full": split?"split": available<min?"compact": "full";
      let pane = panelPane;
      if(layout ==="compact" && pane ==="actions")pane = "params";
      if(mode ==="guide" && guideNeedsPanel()) {
        const target = scripts()[stepIndex].target, node = controls[target]?.input || controls[target];
        pane = layout ==="split" && actionArea.contains(node)?"actions": "params";
      }
      panelBody.dataset.layout = layout;
      panelBody.dataset.pane = pane;
      panelTabs.hidden = layout ==="full";
      for(const b of panelTabs.children) {
        b.hidden = b.dataset.pane ==="actions" && layout !=="split";
        b.classList.toggle("active", b.dataset.pane ===pane);
        b.setAttribute("aria-pressed", String(b.dataset.pane ===pane));
      }
    }
    // 引导期间自动显示目标参数，结束后恢复用户原有偏好。
    function refreshPanel() {
      const required = guideNeedsPanel(), expanded = narrow.matches ? true : (!panelCollapsed || required);
      container.classList.toggle("lab-panel-collapsed", !narrow.matches && !expanded);
      container.classList.toggle("lab-panel-open", narrow.matches && expanded);
      side.hidden = false;
      panelBody.hidden = !expanded;
      panelTitle.hidden = !expanded;
      mini.hidden = expanded || narrow.matches;
      panelToggle.setAttribute("aria-expanded", String(expanded));
      panelToggle.setAttribute("aria-label", expanded?"收起实验参数侧栏": "展开实验参数侧栏");
      panelToggle.title = expanded?"收起参数": "展开参数";
      mobileToggle.setAttribute("aria-expanded", String(expanded));
      shade.hidden = true;
      refreshPanelLayout();
    }
    // 窄屏跳至参数时，为吸顶图表预留空间，避免控件被遮挡。
    function togglePanel() {
      if(narrow.matches) {
        const sticky = getComputedStyle(grid).position === "sticky";
        const header = document.querySelector(".topbar")?.getBoundingClientRect().height || 68;
        const reserved = header + (sticky ? grid.offsetHeight : 0) + 8;
        window.scrollBy({top: side.getBoundingClientRect().top - reserved, behavior: "smooth"});
      }
      else {
        panelCollapsed = !panelCollapsed;
        savePanelPreference(panelCollapsed);
        refreshPanel();
      }
    }
    function onViewport() {
      drawerOpen = false;
      refreshPanel();
      if(mode ==="guide")requestAnimationFrame(showGuide);
    }
    function onResize() {
      refreshPanelLayout();
      if(mode ==="guide")requestAnimationFrame(showGuide);
    }
    function onEscape(e) {
      if(e.key ==="Escape" && narrow.matches && drawerOpen && mode !=="guide") {
        drawerOpen = false;
        refreshPanel();
        mobileToggle.focus();
      }
    }
    narrow.addEventListener("change", onViewport);
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onEscape);
    const foot = card("课堂独立实验");
    foot.style.marginTop = "18px";
    for(const [name, file] of [["材料方向", "第二章独立实验_材料方向.zip"], ["电子方向", "第二章独立实验_电子方向.zip"]]) {
      const preview = document.documentElement.dataset.mode ==="preview",
        row = el("div", "assignment"),
        a = el("a", "secondary", preview?"下载模拟 CSV": "下载实验包"),
        actual = preview?(name ==="材料方向"?"material-demo.csv": "electronics-demo.csv"): file;
      a.href = (document.documentElement.dataset.scope ==="qa"?"../":"")+"downloads/"+actual;
      a.download = actual;
      row.append(el("strong", "", name), a);
      foot.append(row);
    }
    container.append(foot);
    // 实验参数恢复统一初值，训练历史从初始代价开始。
    function fresh() {
      return {
        points: LabModel.fresh(),
        w: 0,
        b: 1,
        rate: .03,
        history: [Science.cost(LabModel.fresh(), 0, 1)],
        points3: LabModel.planePoints(),
        w1: .5,
        w2: .5,
        b3: 0,
        selected: 0,
        selected2: 0,
        t: 0,
        threshold: 3.6,
        ax: 0,
        ay: 1,
        pca: false
      };
    }
    const scripts = () => LabModel.scripts[view];
    function clearTimer() {
      clearTimeout(timer);
      timer = null;
    }
    function cancelLift() {
      if(animation !==null)cancelAnimationFrame(animation);
      animation = null;
    }
    function stopTrain() {
      clearInterval(training);
      training = null;
      if(controls.train)controls.train.textContent = "连续训练";
    }
    // 停止自动演示、连续训练和升维动画。
    function stop() {
      clearTimer();
      stopTrain();
      cancelLift();
      playing = false;
    }
    function setNotice(s = "") {
      if(notice) {
        notice.textContent = s;
        notice.hidden = !s;
      }
    }
    function resetHistory() {
      model.history = [Science.cost(model.points, model.w, model.b)];
    }
    // 自由探索、硬引导与自动演示共用控制区，演示时锁定输入。
    function modeUI() {
      modeBar.replaceChildren();
      modeText = el("strong", "", "");
      modeActions = el("div", "lab-mode-actions");
      if(mode ==="free") {
        modeText.textContent = finished ? (understood?"理解检查通过 · 自由探索":"操作完成 · 试试理解检查") : "自由探索";
        modeActions.append(button("跟我做", () => startMode("guide"), "primary"), button("自动演示", () => startMode("demo"), "secondary"));
      }
      else if(mode ==="guide") {
        const step = scripts()[stepIndex];
        modeText.textContent = "跟我做 · "+(stepIndex+1)+"/"+scripts().length+" "+step.title;
        modeActions.append(button("退出引导", exitMode, "secondary"));
      }
      else {
        modeText.textContent = finished?"自动演示完成": (playing?"正在演示": "演示暂停")+" · "+(stepIndex+1)+"/"+scripts().length+" "+scripts()[stepIndex].title;
        modeActions.append(button(finished?"重新播放": playing?"暂停": "继续播放", () => {
          if(finished)return startMode("demo");
          if(playing) {
            playing = false;
            clearTimer();
            modeUI();
          } else {
            playing = true;
            modeUI();
            schedule(300);
          }
        }, "primary"), button("上一步", () => demoJump(Math.max(0, stepIndex-1)), "secondary"), button("下一步", () => demoJump(Math.min(scripts().length-1, stepIndex+1)), "secondary"), button("自由探索", exitMode, "quiet"));
        modeActions.children[1].disabled = stepIndex ===0;
        modeActions.children[2].disabled = stepIndex ===scripts().length-1;
      }
      modeBar.append(modeText, modeActions);
      if(mode ==="demo")modeBar.append(el("p", "demo-caption", scripts()[stepIndex].text));
      if(mode ==="free" && three(view) && !scene)modeActions.querySelectorAll("button").forEach(b => b.disabled = true);
      refreshPanel();
      controlCard.querySelectorAll("input,select,button").forEach(node => {
        node.disabled = mode ==="demo" || (model?.pca && (node ===controls.ax?.input || node ===controls.ay?.input));
      });
    }
    function exitMode() {
      stop();
      spotlight.hide();
      mode = "free";
      finished = false;
      modeUI();
    }
    // 引导仅开放当前目标，并按目标位置调整参数栏分页。
    function showGuide() {
      if(mode !=="guide" || disposed)return;
      const step = scripts()[stepIndex],
        target = step.target ==="chart"?host.querySelector("canvas"): controls[step.target]?.input || controls[step.target];
      if(!target) {
        modeText.textContent = "正在准备实验视图…";
        return;
      }
      refreshPanel();
      if(narrow.matches && side.contains(target)) {
        const a = target.getBoundingClientRect();
        if(a.top<grid.getBoundingClientRect().bottom || a.bottom>innerHeight-12)target.scrollIntoView({block: "end", behavior: "instant"});
      }
      spotlight.show(target, step, stepIndex, scripts().length, exitMode, side.contains(target)?host:null);
    }
    // 只有完成步骤要求的真实操作才推进引导。
    function advance(target) {
      if(mode !=="guide" || scripts()[stepIndex].target !==target)return;
      if(stepIndex ===scripts().length-1) {
        spotlight.hide();
        mode = "free";
        finished = true;
        modeUI();
        showUnderstanding();
        return;
      }
      stepIndex++;
      modeUI();
      requestAnimationFrame(showGuide);
    }
    // 实际操作与概念理解单独核验，答错时留在同一问题。
    function showUnderstanding() {
      modeBar.querySelector(".lab-understanding")?.remove();
      const [prompt, answers, correct] = LabModel.checks[view];
      const section = el("section", "lab-understanding"), result = el("p", "small");
      section.append(el("strong", "", prompt));
      for(const [i, answer] of answers.entries())section.append(button(answer, () => {
        understood = i ===correct;
        result.textContent = understood?"✓ 理解正确，可以继续自由探索。":"再观察图表，想想刚才改变的量。";
        result.className = understood?"understanding-good":"understanding-wrong";
        if(understood) {
          if(mode ==="demo") { mode = "free"; modeUI(); }
          else modeText.textContent = "理解检查通过 · 自由探索";
        }
      }, "secondary"));
      section.append(result);
      modeBar.append(section);
      section.scrollIntoView({block:"nearest"});
    }
    // 每次开始演示或引导均使用相同初始模型。
    function startMode(next) {
      stop();
      spotlight.hide();
      drawerOpen = false;
      model = fresh();
      axisError = "";
      mode = next;
      finished = false;
      understood = false;
      stepIndex = 0;
      frame = 0;
      syncControls();
      if(scene)scene.reset();
      render();
      modeUI();
      if(next ==="guide")showGuide(); else {
        playing = true;
        modeUI();
        schedule(700);
      }
    }
    function syncControls() {
      for(const [key, control] of Object.entries(controls)) {
        if(control?.set && key in model)control.set(model[key]);
      }
      controls.obs?.set(model.points3[model.selected][2]);
      if(controls.pca)controls.pca.checked = model.pca;
    }
    // 自动演示按照各实验的步骤修改真实模型，不只播放静态图。
    function demoAction(i, frame = 1) {
      if(view ==="fit") {
        if(i ===0) {
          model.points[1] = [2, 4+1.6*frame];
          model.selected2 = 1;
          resetHistory();
        }
        if(i ===1) {
          model.w = 1.45*frame;
          resetHistory();
        }
        if(i ===2)autoFit(false);
      }
      if(view ==="surface") {
        if(i ===0)scene?.orbit(frame*.9);
        if(i ===1) {
          model.w = 2*frame;
          resetHistory();
        }
        if(i ===2)autoFit(false);
      }
      if(view ==="train") {
        if(i ===0 && frame ===1)trainOnce();
        if(i ===1)model.rate = .03+.045*frame;
        if(i ===2)while(model.history.length<2+Math.floor(18*frame))if(!trainOnce())break;
      }
      if(view ==="plane") {
        if(i ===0)scene?.orbit(frame*.85);
        if(i ===1)model.w1 = .5+frame*1.0;
        if(i ===2)model.w2 = .5+frame*.75;
        if(i ===3)model.selected = 7;
        if(i ===4)model.points3[model.selected][2] = LabModel.planePoints()[model.selected][2]+2*frame;
      }
      if(view ==="lift") {
        if(i ===0)scene?.preset("top");
        if(i ===1) {
          model.t = frame;
          scene?.preset("iso");
        }
        if(i ===2)model.threshold = 3.6+1.7*frame;
      }
      if(view ==="projection") {
        if(i ===0)model.ax = 2;
        if(i ===1)model.ay = 3;
        if(i ===2)model.pca = true;
      }
      syncControls();
      render();
    }
    let frame = 0;
    // 按帧推进当前步骤；暂停及切换时清理旧定时器。
    function schedule(ms = 180) {
      clearTimer();
      if(!playing || mode !=="demo" || disposed)return;
      if(frame>=1) {
        if(stepIndex ===scripts().length-1) {
          playing = false;
          finished = true;
          modeUI();
          showUnderstanding();
          return;
        }
        stepIndex++;
        frame = 0;
        modeUI();
      }
      timer = setTimeout(() => {
        if(!playing)return;
        frame = Math.min(1, frame+.2);
        demoAction(stepIndex, frame);
        if(frame<1) {
          schedule(240);
          return;
        }
        if(stepIndex ===scripts().length-1) {
          playing = false;
          finished = true;
          modeUI();
          showUnderstanding();
          return;
        }
        timer = setTimeout(() => {
          if(!playing)return;
          stepIndex++;
          frame = 0;
          modeUI();
          schedule(450);
        }, 1500);
      }, ms);
    }
    function demoJump(i) {
      clearTimer();
      model = fresh();
      scene?.reset();
      for(let j = 0; j<=i; j++)demoAction(j);
      stepIndex = i;
      frame = 1;
      finished = i ===scripts().length-1;
      playing = false;
      modeUI();
      if(finished)showUnderstanding();
    }
    // 输入时即时重绘，确认发生有效变化后才推进引导。
    function slider(key, label, min, max, step, initial, callback) {
      const row = el("div", "slider-row"), l = el("label"), n = el("strong", "", fmt(initial)), input = el("input");
      input.type = "range";
      Object.assign(input, {min, max, step, value: initial});
      input.id = "lab-"+key;
      l.htmlFor = input.id;
      l.append(el("span", "", label), n);
      row.append(l, input);
      parameterFields.append(row);
      let previous = initial;
      input.oninput = () => {
        const v = Number(input.value);
        n.textContent = fmt(v);
        callback(v);
        render();
      };
      input.onchange = () => {
        const v = Number(input.value);
        if(Math.abs(previous-v)>1e-7)advance(key);
        previous = v;
      };
      controls[key] = {row, input, set(v) {
        input.value = v;
        n.textContent = fmt(v);
        previous = v;
      }};
    }
    // 下拉值无效时回退到当前模型值。
    function select(key, label, options, value, callback) {
      const row = el("label", "setting-row"), input = el("select");
      input.setAttribute("aria-label", label);
      options.forEach(([v, t]) => {
        const o = el("option", "", t);
        o.value = v;
        input.append(o);
      });
      input.value = value;
      input.onchange = () => {
        const v = Number(input.value);
        if(callback(v) !==false) {
          render();
          advance(key);
        } else {
          input.value = model[key];
          refreshDiagnostic();
        }
      };
      row.append(el("strong", "", label), input);
      parameterFields.append(row);
      controls[key] = {row, input, set(v) {
        input.value = v;
      }};
    }
    function action(key, label, fn, cls = "secondary", parent = controlCard) {
      const b = button(label, fn, cls);
      b.dataset.action = key;
      controls[key] = b;
      parent.append(b);
      return b;
    }
    function fmt(v) {
      return Number(v.toFixed(3)).toString();
    }
    function line(a, b, c, d, color, width = 1.5) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
    }
    function dot(x, y, color, r = 6, stroke = false) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI*2);
      ctx.fill();
      if(stroke) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    function text(s, x, y, align = "left", color = "#526c74") {
      ctx.font = "12px system-ui";
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(String(s), x, y);
    }
    // 统一二维坐标转换，并留出轴标签与刻度空间。
    function plotAxes(xTicks, yTicks, xLabel, yLabel) {
      const L = W<420?52: 64,
        R = 25,
        T = 37,
        B = 44,
        xmin = xTicks[0],
        xmax = xTicks.at(-1),
        ymin = yTicks[0],
        ymax = yTicks.at(-1),
        x = v => L+(v-xmin)/(xmax-xmin)*(W-L-R),
        y = v => H-B-(v-ymin)/(ymax-ymin)*(H-T-B);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#f5f9f8";
      ctx.fillRect(0, 0, W, H);
      xTicks.forEach(v => {
        line(x(v), T, x(v), H-B, "#dce7e4", 1);
        text(fmt(v), x(v), H-B+17, "center");
      });
      yTicks.forEach(v => {
        line(L, y(v), W-R, y(v), "#dce7e4", 1);
        text(fmt(v), L-8, y(v)+4, "right");
      });
      line(L, T, L, H-B, "#81999c", 1.5);
      line(L, H-B, W-R, H-B, "#81999c", 1.5);
      text(yLabel, L, 20);
      text(xLabel, (L+W-R)/2, H-8, "center");
      axes = {x, y, L, R, T, B, xmin, xmax, ymin, ymax};
      return axes;
    }
    const ticks = (lo, hi, n) => Array.from({length: n+1}, (_, i) => lo+(hi-lo)*i/n);
    // 图形限制在绘图区内，防止预测线越过轴和标签。
    function clipPlot(fn) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(axes.L, axes.T, W-axes.L-axes.R, H-axes.T-axes.B);
      ctx.clip();
      fn();
      ctx.restore();
    }
    // 通过数据坐标绘制回归线、样本与残差。
    function fitDraw() {
      const [lo, hi] = [Math.min(0, model.b, 6*model.w+model.b), Math.max(12, model.b, 6*model.w+model.b)];
      const {x, y} = plotAxes(ticks(0, 6, 6), ticks(Math.floor(lo/2)*2, Math.ceil(hi/2)*2, 6), "输入 x", "目标 y");
      clipPlot(() => {
        line(x(0), y(model.b), x(6), y(6*model.w+model.b), palette.orange, 3);
        model.points.forEach(([a, b], i) => {
          ctx.setLineDash([4, 4]);
          line(x(a), y(b), x(a), y(model.w*a+model.b), palette.red, i ===model.selected2?2.6: 1.3);
          ctx.setLineDash([]);
          dot(x(a), y(b), palette.blue, i ===model.selected2?8: 6, true);
        });
      });
    }
    // 根据训练代价真实范围计算纵轴和迭代刻度。
    function traceDraw() {
      const xs = LabModel.iterationTicks(model.history.length-1);
      const peak = Math.max(.01, ...model.history), power = 10**Math.floor(Math.log10(peak/4)), inc = Math.ceil(peak*1.15/4/power)*power, ymax = 4*inc;
      const {x, y} = plotAxes(xs, ticks(0, ymax, 4), "迭代次数", "半均方代价 J");
      clipPlot(() => {
        for(let i = 1; i<model.history.length; i++)line(x(i-1), y(model.history[i-1]), x(i), y(model.history[i]), palette.teal, 2.5);
      });
      dot(x(model.history.length-1), y(model.history.at(-1)), palette.orange, 6, true);
    }
    // 坐标投影与 PCA 共用原始样本颜色，方便对照。
    function projectionDraw() {
      const data = pcaData.map((p, i) => model.pca?[...pca.coords[i], p.cls]: [p.x[model.ax], p.x[model.ay], p.cls]),
        domain = j => {
        const lo = Math.floor(Math.min(...data.map(p => p[j]))-.15), hi = Math.ceil(Math.max(...data.map(p => p[j]))+.15);
        const step = Math.max(1, Math.ceil((hi-lo)/(W<420?4: 6))), start = Math.floor(lo/step)*step, end = Math.ceil(hi/step)*step;
        return Array.from({length: (end-start)/step+1}, (_, i) => start+i*step);
      },
        a = plotAxes(domain(0), domain(1), model.pca?"主成分 PC1": "特征 "+(model.ax+1), model.pca?"主成分 PC2": "特征 "+(model.ay+1));
      clipPlot(() => data.forEach(p => dot(a.x(p[0]), a.y(p[1]), [palette.blue, palette.orange, palette.teal][p[2]], 5, true)));
    }
    function metrics(items) {
      stats.replaceChildren();
      for(const [label, value] of items) {
        const d = el("div", "stat");
        d.append(el("strong", "", typeof value ==="number"?fmt(value): value), el("span", "", label));
        stats.append(d);
      }
    }
    // 独立显示各样本残差平方及当前选中点。
    function residuals() {
      if(!barArea)return;
      const values = LabModel.residualSquares(model.points, model.w, model.b),
        max = Math.max(.001, ...values),
        sel = model.selected2,
        [x, y] = model.points[sel],
        pred = model.w*x+model.b;
      barArea.replaceChildren();
      const row = el("div", "residual-head");
      row.append(el("strong", "", "残差平方 e²"), el("span", "small muted", "点 "+(sel+1)+"：实测 "+fmt(y)+" · 预测 "+fmt(pred)+" · e = "+fmt(pred-y)+" · e² = "+fmt(values[sel])));
      barArea.append(row);
      const bars = el("div", "residual-bars");
      values.forEach((v, i) => {
        const b = button("", () => {
          model.selected2 = i;
          render();
        }, "residual-bar"+(i ===sel?" active": "")),
          track = el("span", "residual-bar-track"),
          fill = el("i");
        fill.style.height = v/max*100+"%";
        track.append(fill);
        b.append(el("b", "", fmt(v)), track, el("span", "", "点 "+(i+1)));
        bars.append(b);
      });
      barArea.append(bars);
    }
    // 使用模型诊断结果标记异常控件及提示颜色。
    function refreshDiagnostic() {
      if(!diagnostic || !model)return;
      const d = LabModel.diagnose(view, model, Science, {elevation: scene?.elevation() ?? null, rings, axisError});
      diagnostic.dataset.kind = d.kind;
      diagnostic.textContent = d.text;
      for(const [key, c] of Object.entries(controls)) {
        if(!c.row)continue;
        const bad = d.keys.includes(key);
        c.row.classList.toggle("param-warning", bad);
        c.input.setAttribute("aria-invalid", String(bad));
      }
    }
    // 根据当前实验构建知识卡片，展开状态与参数状态分离。
    function buildKnowledge() {
      knowledgeCard.replaceChildren(el("h2", "lab-knowledge-heading", "知识卡片"));
      knowledgeReadout = null;
      LabModel.cards[view].forEach(([icon, title, formula, desc], i) => {
        const open = i ===activeKnowledge,
          k = el("section", "lab-kcard"+(open?" open": "")),
          head = button("", () => {
          activeKnowledge = open?-1: i;
          buildKnowledge();
          updateKnowledge();
          knowledgeCard.querySelectorAll(".lab-khead")[i]?.focus();
        }, "lab-khead");
        head.setAttribute("aria-expanded", String(open));
        head.append(el("span", "lab-kicon", icon), el("strong", "", title), el("span", "lab-kchev", "⌄"));
        k.append(head);
        if(open) {
          const body = el("div", "lab-kbody"), example = el("div", "lab-kexample");
          knowledgeReadout = el("strong", "");
          example.append(el("span", "", "当前实验"), knowledgeReadout);
          body.append(el("div", "lab-formula", formula), el("p", "", desc), example);
          k.append(body);
        }
        knowledgeCard.append(k);
      });
    }
    // 公式中的示例数值以当前模型计算，不重复生成静态示例。
    function updateKnowledge() {
      if(!knowledgeReadout || activeKnowledge<0)return;
      const m = model, i = activeKnowledge;
      const f = fmt;
      let values = [];
      if(["fit", "surface", "train"].includes(view)) {
        const [x, y] = m.points[m.selected2],
          pred = m.w*x+m.b,
          j = Science.cost(m.points, m.w, m.b),
          g = Science.gradient(m.points, m.w, m.b),
          best = LabModel.leastSquares(m.points),
          next = Science.step(m.points, m.w, m.b, m.rate);
        if(view ==="fit")values = ["点 "+(m.selected2+1)+"：e = "+f(pred-y), "J = "+f(j), "ŷ = "+f(pred)+"（x = "+f(x)+"）"];
        if(view ==="surface")values = ["J = "+f(j), "w = "+f(m.w)+" · b = "+f(m.b), best?"最小 J = "+f(Science.cost(m.points, best.w, best.b)): "斜率不唯一"];
        if(view ==="train")values = ["下一步 J = "+f(next.cost), "∂J/∂w = "+f(g[0])+" · ∂J/∂b = "+f(g[1]), "迭代 "+(m.history.length-1)+" 次 · J = "+f(j)];
      }
      if(view ==="plane") {
        const [x, z, y] = m.points3[m.selected], pred = m.w1*x+m.w2*z+m.b3;
        values = ["点 "+(m.selected+1)+"：ŷ = "+f(pred), "e = "+f(pred-y), "w₁ = "+f(m.w1)+" · w₂ = "+f(m.w2)];
      }
      if(view ==="lift") {
        const hit = rings.filter(([x, z, c]) => Number(x*x+z*z>m.threshold) ===c).length;
        values = ["升维进度 "+Math.round(m.t*100)+"%", m.t ===1?"正确率 "+f(hit/rings.length*100)+"%": "完成升维后比较正确率", m.t ===1?"3 个特征": "2 → 3 个特征"];
      }
      if(view ==="projection")values = [m.pca?"当前：PCA 投影": "特征 "+(m.ax+1)+" / 特征 "+(m.ay+1), m.pca?"PC1 / PC2": "开启 PCA 可观察主成分", "前两主成分： "+f(pca.ratio*100)+"%"];
      knowledgeReadout.textContent = values[i] || "";
    }
    // 统一刷新二维图、三维场景、指标和知识卡片。
    function render() {
      if(disposed || !stats)return;
      if(ctx && W && H) {
        if(view ==="fit")fitDraw();
        if(view ==="train")traceDraw();
        if(view ==="projection")projectionDraw();
      }
      if(scene) {
        if(view ==="surface")scene.surface(model.points, model.w, model.b, Science.cost);
        if(view ==="plane")scene.regression(model.points3, model.w1, model.w2, model.b3, model.selected);
        if(view ==="lift")scene.lift(rings, model.t, model.threshold);
      }
      if(["fit", "surface", "train"].includes(view)) {
        const g = Science.gradient(model.points, model.w, model.b);
        if(view ==="fit") { const [x,y] = model.points[model.selected2]; const e = model.w*x+model.b-y; metrics([["半均方代价 J", Science.cost(model.points, model.w, model.b)], ["所选点残差 e", e], ["所选点 e²", e*e]]); }
        else metrics([["半均方代价 J", Science.cost(model.points, model.w, model.b)], ["斜率梯度", g[0]], ["截距梯度", g[1]]]);
      }
      if(view ==="fit")residuals();
      if(view ==="plane") {
        const J = model.points3.reduce((s, [x, z, y]) => s+(model.w1*x+model.w2*z+model.b3-y)**2, 0)/(2*model.points3.length);
        metrics([["半均方代价", J], ["特征数", "2"], ["观测点", String(model.points3.length)]]);
      }
      if(view ==="lift") {
        const hit = rings.filter(([x, z, c]) => Number(x*x+z*z>model.threshold) ===c).length;
        metrics([["特征维数", model.t ===1?"3": model.t ===0?"2": "2→3"], ["阈值 φ", model.threshold], ["分离正确率", model.t ===1?Math.round(hit/rings.length*100)+"%": "—"]]);
      }
      if(view ==="projection") {
        metrics([["原始维数", "4"], ["显示维数", "2"], [model.pca?"解释方差": "样本数", model.pca?fmt(pca.ratio*100)+"%": String(pcaData.length)]]);
        for(const key of ["ax", "ay"])if(controls[key]?.input)controls[key].input.disabled = model.pca || mode ==="demo";
      }
      refreshDiagnostic();
      updateKnowledge();
      spotlight.position();
    }
    // 自动拟合使用解析最小二乘解。
    function autoFit(guide = true) {
      const best = LabModel.leastSquares(model.points);
      if(!best) {
        setNotice("所有横坐标相同，斜率不唯一。");
        return;
      }
      Object.assign(model, best);
      resetHistory();
      syncControls();
      render();
      if(guide)advance("fit");
    }
    // 更新一次梯度，并在超出代价或迭代上限时停止。
    function trainOnce() {
      if(model.history.length>=1001) {
        stopTrain();
        setNotice("已达 1000 次迭代。");
        return false;
      }
      const n = Science.step(model.points, model.w, model.b, model.rate);
      if(!Number.isFinite(n.cost) || n.cost>1e10) {
        stopTrain();
        setNotice("代价过大，训练已暂停。降低学习率后复位。");
        return false;
      }
      model.w = n.w;
      model.b = n.b;
      model.history.push(n.cost);
      syncControls();
      render();
      setNotice("迭代 "+(model.history.length-1)+" 次");
      return true;
    }
    // 按时间插值显示新增特征，尊重减少动画的偏好。
    function animateLift() {
      cancelLift();
      scene?.preset("iso");
      const start = performance.now(),
        from = model.t ===1?0: model.t,
        reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("no-motion");
      function frame(now) {
        model.t = reduced?1: Math.min(1, from+(now-start)/1400);
        syncControls();
        render();
        if(model.t<1)animation = requestAnimationFrame(frame); else {
          animation = null;
          advance("lift");
        }
      }
      animation = requestAnimationFrame(frame);
    }
    // 复位参数时保留用户拖动后的样本。
    function resetParams() {
      stopTrain();
      cancelLift();
      const points = model.points, pts3 = model.points3;
      model = fresh();
      model.points = points;
      model.points3 = pts3;
      resetHistory();
      syncControls();
      render();
      setNotice();
    }
    // 切换实验前释放旧资源；异步加载通过令牌防止旧场景覆盖新场景。
    function switchView(id) {
      stop();
      spotlight.hide();
      observer?.disconnect();
      scene?.dispose();
      scene = null;
      ctx = null;
      drag = null;
      barArea?.remove();
      barArea = null;
      view = id;
      token++;
      model = fresh();
      mode = "free";
      stepIndex = 0;
      frame = 0;
      finished = false;
      controls = {};
      axisError = "";
      activeKnowledge = 0;
      panelPane = "params";
      modeUI();
      tabs.querySelectorAll("button").forEach(b => {
        b.classList.toggle("active", b.dataset.lab ===id);
        b.setAttribute("aria-pressed", String(b.dataset.lab ===id));
      });
      chartCard.replaceChildren();
      controlCard.replaceChildren();
      knowledgeCard.replaceChildren();
      chartHead = el("div", "lab-card-heading");
      chartHead.append(el("h2", "", chartTitles[id]));
      chartCard.append(chartHead);
      host = el("div", "lab-view"+(three(id)?" three-view": ""));
      chartCard.append(host);
      legend = el("div", "plot-key");
      stats = el("div", "lab-stats");
      chartCard.append(legend, stats);
      panelBody.scrollTop = 0;
      parameterFields = el("div", "lab-parameter-fields");
      actionArea = el("div", "lab-action-area");
      diagnostic = el("div", "lab-diagnostic");
      diagnostic.setAttribute("role", "status");
      notice = el("div", "lab-action-notice");
      notice.setAttribute("role", "status");
      notice.hidden = true;
      controlCard.append(parameterFields, diagnostic, actionArea);
      buildKnowledge();
      const tags = items => items.forEach(([s, c]) => {
        const t = el("span", "", s);
        t.style.setProperty("--dot", c);
        legend.append(t);
      });
      if(three(id)) {
        const cameraTools = el("div", "camera-tools");
        chartHead.append(cameraTools);
        for(const [key, label] of [["iso", "立体"], ["top", "俯视"], ["front", "正视"]])action(key, label, () => {
          if(scene) {
            scene.preset(key);
            advance(key);
          }
        }, "", cameraTools);
        host.append(el("p", "lab-notice", "正在准备三维视图…"));
        const current = token;
        import("./core/scene3d.js?v=3.2.1").then(mod => {
          if(disposed || current !==token)return;
          host.replaceChildren();
          try {
            scene = mod.createScene(host);
            host.dataset.renderer = "webgl";
            scene.onOrbit(() => advance("chart"));
            scene.onViewChange(refreshDiagnostic);
            render();
            modeUI();
            if(mode ==="guide")showGuide();
          } catch(e) {
            scene?.dispose();
            scene = null;
            host.replaceChildren(el("p", "lab-notice", "无法初始化 WebGL2，请启用浏览器硬件加速。"));
            if(mode ==="guide")exitMode();
          }
        }).catch(() => {
          if(current ===token)host.replaceChildren(el("p", "lab-notice", "三维资源加载失败，请刷新后重试。"));
        });
      } else {
        plot = el("canvas");
        plot.setAttribute("aria-label", names[id]+"交互图表");
        host.append(plot);
        function resize() {
          if(disposed || !host.isConnected)return;
          const w = Math.floor(host.clientWidth), h = Math.floor(host.clientHeight);
          if(w<1 || h<1 || (w ===W && h ===H && ctx))return;
          W = w;
          H = h;
          const d = Math.min(devicePixelRatio || 1, 2);
          plot.width = Math.round(w*d);
          plot.height = Math.round(h*d);
          ctx = plot.getContext("2d");
          ctx.scale(d, d);
          render();
        }
        observer = new ResizeObserver(resize);
        observer.observe(host);
        resize();
        if(id ==="fit") {
          const pos = e => {
            const r = plot.getBoundingClientRect();
            return [(e.clientX-r.left)*W/r.width, (e.clientY-r.top)*H/r.height];
          };
          plot.onpointerdown = e => {
            if(!axes)return;
            const [x, y] = pos(e), i = model.points.findIndex(p => Math.hypot(axes.x(p[0])-x, axes.y(p[1])-y)<20);
            if(i>=0) {
              drag = {i, from: model.points[i].slice()};
              model.selected2 = i;
              plot.setPointerCapture(e.pointerId);
              render();
            }
          };
          plot.onpointermove = e => {
            if(!drag)return;
            const [x, y] = pos(e), a = axes;
            model.points[drag.i] = [clamp((x-a.L)/(W-a.L-a.R)*6, 0, 6), clamp(a.ymin+(H-a.B-y)/(H-a.T-a.B)*(a.ymax-a.ymin), 0, 12)];
            resetHistory();
            render();
          };
          plot.onpointerup = () => {
            if(!drag)return;
            const p = model.points[drag.i], moved = Math.hypot(p[0]-drag.from[0], p[1]-drag.from[1])>.08;
            drag = null;
            if(moved)advance("chart");
          };
          plot.onpointercancel = () => {
            drag = null;
          };
        }
      }
      const actions = el("div", "actions");
      if(["fit", "surface", "train"].includes(id)) {
        slider("w", "斜率 w", -5, 8, .01, model.w, v => {
          model.w = v;
          resetHistory();
        });
        slider("b", "截距 b", -10, 15, .01, model.b, v => {
          model.b = v;
          resetHistory();
        });
        if(id ==="train") {
          slider("rate", "学习率 α", 0, .6, .005, model.rate, v => model.rate = v);
          action("step", "训练一步", () => {
            if(trainOnce())advance("step");
          }, "primary", actions);
          action("train", "连续训练", () => {
            if(training) {
              stopTrain();
              return;
            }
            controls.train.textContent = "暂停训练";
            training = setInterval(() => {
              if(trainOnce())advance("train");
            }, 250);
          }, "secondary", actions);
        }
        else action("fit", "自动拟合", () => autoFit(), "primary", actions);
        action("reset", "复位参数", resetParams, "secondary", actions);
        action("restore", "恢复数据", () => {
          model.points = LabModel.fresh();
          resetHistory();
          render();
        }, "secondary", actions);
        if(id ==="fit") {
          tags([["观测点", palette.blue], ["预测线", palette.orange], ["残差", palette.red]]);
          barArea = el("div", "residuals");
          container.insertBefore(barArea, foot);
        } else if(id ==="train")tags([["训练代价", palette.teal], ["当前迭代", palette.orange]]); else tags([["代价曲面", palette.teal], ["当前参数", palette.orange]]);
      } else if(id ==="plane") {
        slider("w1", "权重 w₁", -1, 2.5, .01, model.w1, v => model.w1 = v);
        slider("w2", "权重 w₂", -1, 2.5, .01, model.w2, v => model.w2 = v);
        slider("b3", "截距 b", -2, 5, .01, model.b3, v => model.b3 = v);
        select("selected", "观测点", model.points3.map((_, i) => [i, "观测点 "+(i+1)]), model.selected, v => {
          if(v ===model.selected)return false;
          model.selected = v;
          controls.obs.set(model.points3[v][2]);
        });
        slider("obs", "实测目标 y", -7, 12, .05, model.points3[0][2], v => model.points3[model.selected][2] = v);
        action("restore", "恢复初始数据", () => {
          model.points3 = LabModel.planePoints();
          resetParams();
        }, "primary", actions);
        action("reset", "复位参数", resetParams, "secondary", actions);
        tags([["观测点", palette.blue], ["预测平面", palette.teal], ["残差", palette.red]]);
      } else if(id ==="lift") {
        slider("t", "升维进度", 0, 1, .01, model.t, v => model.t = v);
        slider("threshold", "分离阈值 φ", .5, 6, .05, model.threshold, v => model.threshold = v);
        action("lift", "升维演示", animateLift, "primary", actions);
        action("reset", "回到二维", () => {
          cancelLift();
          model.t = 0;
          scene?.preset("top");
          syncControls();
          render();
        }, "secondary", actions);
        tags([["内圈", palette.blue], ["外圈", palette.orange], ["分离平面", palette.teal]]);
      } else {
        const opts = Array.from({length: 4}, (_, i) => [i, "特征 "+(i+1)]);
        select("ax", "横轴", opts, model.ax, v => {
          if(v ===model.ay) {
            axisError = "ax";
            return false;
          }
          axisError = "";
          model.ax = v;
          setNotice();
        });
        select("ay", "纵轴", opts, model.ay, v => {
          if(v ===model.ax) {
            axisError = "ay";
            return false;
          }
          axisError = "";
          model.ay = v;
          setNotice();
        });
        const row = el("label", "setting-row"), check = el("input", "switch");
        check.type = "checkbox";
        check.setAttribute("aria-label", "PCA 主成分投影");
        check.onchange = () => {
          model.pca = check.checked;
          axisError = "";
          render();
          if(model.pca)advance("pca");
        };
        controls.pca = check;
        row.append(el("strong", "", "PCA 主成分投影"), check);
        parameterFields.append(row);
        action("restore", "恢复坐标投影", () => {
          model.ax = 0;
          model.ay = 1;
          model.pca = false;
          axisError = "";
          syncControls();
          render();
        }, "secondary", actions);
        tags([["类别 A", palette.blue], ["类别 B", palette.orange], ["类别 C", palette.teal]]);
      }
      actionArea.append(actions, notice);
      render();
      modeUI();
    }
    for(const [id, name] of Object.entries(names)) {
      const b = button(name, () => switchView(id), "tab");
      b.dataset.lab = id;
      tabs.append(b);
    }
    const requested = sessionStorage.getItem("ml-lab-open");
    sessionStorage.removeItem("ml-lab-open");
    switchView(names[initialView]?initialView:names[requested]?requested:"fit");
    return () => {
      disposed = true;
      token++;
      stop();
      spotlight.dispose();
      observer?.disconnect();
      scene?.dispose();
      narrow.removeEventListener("change", onViewport);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onEscape);
      container.classList.remove("lab-workspace", "lab-panel-collapsed", "lab-panel-open");
    };
  }
  window.Lab = {mount};
})();

