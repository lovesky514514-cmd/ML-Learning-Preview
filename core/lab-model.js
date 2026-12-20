(function(root) {
  // 引导步骤明确要求实际交互，不能通过仅点击提示跳过。
  const steps = {
    fit: [["chart", "移动散点", "拖动任意蓝色观测点，直到它明显改变位置。"], ["w", "调节斜率", "拖动斜率滑块，观察预测线和残差。"], ["fit", "最小二乘拟合", "点击自动拟合，观察代价下降。"]],
    surface: [["chart", "旋转代价曲面", "按住三维图拖动，真实改变观察角度。"], ["w", "移动参数点", "改变斜率，观察橙点沿曲面移动。"], ["fit", "寻找最小值", "点击自动拟合，让参数点移动到谷底。"]],
    train: [["step", "训练一次", "点击训练一步，查看迭代 1 的代价值。"], ["rate", "调整学习率", "移动学习率滑块，改变下一次更新幅度。"], ["train", "连续训练", "启动训练，在真实迭代发生后完成引导。"]],
    plane: [["chart", "旋转三维数据", "拖动观察不同方向的预测平面。"], ["w1", "改变第一特征权重", "移动 w₁，查看平面倾斜。"], ["w2", "改变第二特征权重", "移动 w₂，查看另一方向的倾斜。"], ["selected", "选择观测点", "选择另一个观测点。"], ["obs", "改变目标值", "拖动实测目标值，观察该点与平面的残差。"]],
    lift: [["top", "从二维观察", "点击俯视，观察内外两圈的二维分布。"], ["lift", "进行升维", "点击升维演示，等待新特征生成并观察三维分布。"], ["threshold", "调节分离阈值", "改变分离平面的高度，比较分类正确率。"]],
    projection: [["ax", "切换横轴", "从下拉框选取其他有效特征。"], ["ay", "切换纵轴", "选择另一个有效特征，比较点群。"], ["pca", "主成分投影", "打开 PCA，观察四个特征的联合投影。"]]
  };
  const scripts = Object.fromEntries(Object.entries(steps).map(([k, v]) => [k, v.map(([target, title, text]) => ({target, title, text}))]));
  // 每个实验的三张知识卡片：概念、公式与当前实验读数对应。
  const cards = {
    fit: [["e", "残差", "e = ŷ − y", "预测值减实测值；正值表示高估，负值表示低估。红线表示残差大小。"], ["J", "代价函数", "J = Σe² / (2m)", "所有残差平方的平均值再除以 2，越小表示拟合越好。"], ["ŷ", "线性预测", "ŷ = wx + b", "斜率决定直线倾斜程度，截距决定直线高度。"]],
    surface: [["J", "代价曲面", "J(w,b) = Σ(wx + b − y)² / (2m)", "曲面高度是代价，橙点对应当前参数。"], ["w", "参数空间", "(w, b)", "每组斜率、截距在曲面中对应一个点。"], ["↓", "最小二乘", "min J(w,b)", "谷底对应残差平方和最小的参数。"]],
    train: [["α", "学习率", "w′ = w − α·∂J/∂w", "学习率决定每次参数更新的幅度。过大时可能越过谷底。"], ["∇", "梯度", "∂J/∂w = Σ(ŷ − y)x / m", "梯度指出代价增加最快的方向，训练沿反方向更新。"], ["J", "收敛", "J = Σ(ŷ − y)² / (2m)", "观察迭代后代价是否下降；接近谷底时变化逐渐减小。"]],
    plane: [["ŷ", "多特征预测", "ŷ = w₁x₁ + w₂x₂ + b", "两个特征共同决定预测平面的高度。"], ["e", "纵向残差", "e = ŷ − y", "预测减实测；红线连接同一特征坐标的两个值。"], ["w", "特征权重", "(w₁,w₂)", "分别改变两个权重，平面沿不同方向倾斜。"]],
    lift: [["φ", "非线性特征", "φ = x₁² + x₂²", "把距离原点的平方作为新特征，内外两圈在高度上分开。"], ["↔", "分离阈值", "φ > 阈值 → 外圈", "调整分离平面高度，比较误分样本的数量。"], ["3D", "特征升维", "(x₁,x₂) → (x₁,x₂,φ)", "新特征由原始特征计算，不增加样本或独立观测信息。"]],
    projection: [["x", "坐标投影", "(x₁,…,x₄) → (xᵢ,xⱼ)", "选取两个不同特征，观察同一组样本的分布。"], ["PC", "主成分分析", "PC = XₛV", "对标准化数据寻找方差最大的正交方向。"], ["%", "解释方差", "(λ₁+λ₂) / Σλᵢ", "前两个主成分保留的方差比例，不等于分类准确率。"]]
  };
  // 使用当前模型、实际下一步代价和观测视角判断参数风险。
  function diagnose(view, m, science, {elevation = null, rings = [], axisError = ""} = {}) {
    if(view ==="train") {
      const j = science.cost(m.points, m.w, m.b), next = science.step(m.points, m.w, m.b, m.rate).cost;
      if(!Number.isFinite(next) || next>j+Math.max(1e-8, j*1e-7))return {kind: "bad", keys: ["rate"], text: "学习率过大 · 下一步代价将上升"};
      if(m.rate ===0)return {kind: "warn", keys: [], text: "学习率为 0 · 参数不会更新"};
    }
    if(view ==="fit" && m.points.some(([x]) => m.w*x+m.b<0 || m.w*x+m.b>12))return {kind: "warn", keys: [], text: "预测值超出原观测范围，模型仍可计算"};
    if(["surface", "plane", "lift"].includes(view) && elevation !==null && !(view ==="lift" && m.t ===0)) {
      if(Math.abs(elevation)<8)return {kind: "bad", keys: [], text: "观察角度过低 · 高度变化不易辨认"};
      if(Math.abs(elevation)>82)return {kind: "warn", keys: [], text: "接近俯视 · 可切换至立体视角"};
    }
    if(view ==="lift" && m.t ===1 && rings.length) {
      const misses = rings.filter(([x, z, c]) => Number(x*x+z*z>m.threshold) !==c).length;
      if(misses)return {kind: "bad", keys: ["threshold"], text: "当前分离阈值 · "+misses+" 个样本误分"};
    }
    if(view ==="projection" && axisError)return {kind: "bad", keys: [axisError], text: "横轴和纵轴必须是不同特征"};
    return {kind: "ok", keys: [], text: view ==="train"?"下一步更新不会增加代价": view ==="lift" && m.t ===0?"二维观察 · 可开始升维": view ==="fit"?"比较残差：越接近零，拟合越好":view ==="surface"?"橙点高度代表当前训练代价":view ==="plane"?"改变权重可观察平面与残差":view ==="projection"?"观察同一批样本在不同坐标下的分布":"观察分离平面与两类样本"};
  }
  const fresh = () => [[1, 2], [2, 4], [3, 4.8], [4, 7], [5, 8.5]];
  // 确定性生成带少量扰动的回归样本，确保实验可重复。
  const planePoints = () => Array.from({length: 20}, (_, i) => {
    const x = (i%5-2)*1.15+.13*Math.sin(i*2), z = (Math.floor(i/5)-1.5)*1.55+.15*Math.cos(i*3);
    return [x, z, 1.35*x+.7*z+2+Math.sin(i*4)*.65];
  });
  // 残差平方始终在数据坐标中计算，与像素缩放无关。
  const residualSquares = (points, w, b) => points.map(([x, y]) => (y-w*x-b)**2);
  // 刻度保持整数并覆盖当前最大迭代次数。
  function iterationTicks(n) {
    const step = Math.max(1, Math.ceil(n/6)), max = Math.max(6, Math.ceil((n+1)/step)*step);
    return Array.from({length: Math.floor(max/step)+1}, (_, i) => i*step);
  }
  // 用协方差与方差求最小二乘解，横坐标无变化时拒绝不唯一解。
  function leastSquares(points) {
    const m = points.length, mx = points.reduce((s, p) => s+p[0], 0)/m, my = points.reduce((s, p) => s+p[1], 0)/m, d = points.reduce((s, p) => s+(p[0]-mx)**2, 0);
    if(d<1e-10)return null;
    const w = points.reduce((s, p) => s+(p[0]-mx)*(p[1]-my), 0)/d;
    return {w, b: my-w*mx};
  }
  const checks = {
    fit: ["同一组样本中，残差平方总和变小意味着什么？", ["训练数据上的拟合更好", "所有新样本一定预测准确"], 0],
    surface: ["曲面上两个位置高度相同，说明什么？", ["两组参数完全相同", "训练代价相同"], 1],
    train: ["同一数据下，学习率过大可能发生什么？", ["代价反复升高或发散", "必然更快到达最优参数"], 0],
    plane: ["固定 x₂，增大 w₁ 会改变什么？", ["所有样本的真实目标", "沿 x₁ 方向预测面的斜率"], 1],
    lift: ["新增 φ=x₁²+x₂² 引入了什么？", ["由原特征计算的新表示", "独立测量的新样本"], 0],
    projection: ["PCA 的解释方差 90% 表示什么？", ["分类准确率为 90%", "保留约 90% 的标准化数据方差"], 1]
  };
  const api = {checks, scripts, cards, diagnose, fresh, planePoints, residualSquares, iterationTicks, leastSquares};
  if(typeof module !=="undefined")module.exports = api; else root.LabModel = api;
})(typeof window ==="undefined"?globalThis: window);
