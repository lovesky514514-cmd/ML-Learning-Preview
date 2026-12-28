// 核心题覆盖本关目标，其余题按需拓展；原题编号保持稳定。
(function(root) {
  const plans = {
    "ml-01-01": [[0, 6], "图书馆用过去的借阅量训练模型，再预测下个月的借阅量。"],
    "ml-01-02": [[4, 7], "有质检标签时可以学习分类；只有尺寸和重量时可以寻找相似组。"],
    "ml-01-03": [[0, 2], "预测温度 36.5°C 是回归；预测故障编号 0 或 1 是分类。"],
    "ml-01-04": [[1, 4, 2], "100 件产品中仅 2 件不合格，全部猜合格也有 98% 正确率。"],
    "ml-01-05": [[0, 3], "横向相差 3、纵向相差 4 的两个点，距离为 5。"],
    "ml-01-06": [[3, 4], "按消费行为分组得到的客户群，还需要额外证据才能解释其含义。"],
    "ml-01-07": [[2, 6], "先运行赋值单元，再运行依赖它的计算单元。重启后变量消失。"],
    "ml-01-08": [[0, 4, 6], "预测混凝土强度时，配方在试验前可知，最终强度仍要独立实测。"],
    "ml-02-01": [[1, 2], "ŷ = 2x + 3：x 每增加 1，预测值增加 2。"],
    "ml-02-02": [[0, 3], "预测 8、实测 10，残差是 −2，平方误差是 4。"],
    "ml-02-03": [[1, 6], "一条预测线对应参数 (w,b)，训练代价只是它在当前数据上的表现。"],
    "ml-02-04": [[2, 4, 7], "w=4、梯度=2、学习率=0.1，更新得到 w=3.8。"],
    "ml-02-05": [[1, 2, 5], "单个样本的斜率梯度等于残差乘以输入；全批梯度再取平均。"],
    "ml-02-06": [[1, 3], "面积与房龄分别乘以各自权重，再加截距得到预测。"],
    "ml-02-07": [[1, 3], "训练均值 20、标准差 5，输入 30 标准化后是 2。"],
    "ml-02-08": [[0, 6, 3], "训练误差小的模型未必更适合新的、更晚采集的样本。"]
  };
  function core(unit) {
    return plans[unit.id]?.[0].map(i => unit.questions[i]) || unit.questions.slice(0, unit.coreCount ?? unit.questions.length);
  }
  function extra(unit) {
    const ids = new Set(core(unit).map(q => q.id));
    return unit.questions.filter(q => !ids.has(q.id));
  }
  function example(unit) {
    return plans[unit.id]?.[1] || unit.example || "";
  }
  // 拓展题仍是原课程中的真实题目，作答记录归属各自题号。
  function transfer(unit, question) {
    return extra(unit).find(q => q.id !== question.id && q.type === question.type) ||
      unit.questions.find(q => q.id !== question.id);
  }
  const api = {core, extra, example, transfer};
  if(typeof module !== "undefined")module.exports = api; else root.Curriculum = api;
})(typeof window === "undefined" ? globalThis : window);

