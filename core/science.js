(function(root) {
  "use strict";
  function predict(x, w, b) {
    return w*x+b;
  }
  // 半均方代价 J；空数据不定义损失。
  function cost(points, w, b) {
    if(!points.length)throw new RangeError("训练数据为空");
    return points.reduce((s, [x, y]) => s+(predict(x, w, b)-y)**2, 0)/(2*points.length);
  }
  // 对斜率和截距分别求偏导，使用更新前的参数。
  function gradient(points, w, b) {
    if(!points.length)throw new RangeError("训练数据为空");
    let dw = 0, db = 0;
    // 两个梯度使用同一旧参数和残差。
    points.forEach(([x, y]) => {
      const error = predict(x, w, b)-y;
      dw +=error*x;
      db +=error;
    });
    return [dw/points.length, db/points.length];
  }
  // 一次梯度下降同时更新两个参数，返回新代价和旧梯度。
  function step(points, w, b, rate) {
    if(!Number.isFinite(rate) || rate<0)throw new RangeError("学习率必须非负且有限");
    const [dw, db] = gradient(points, w, b);
    const next = [w-rate*dw, b-rate*db];
    return {w: next[0], b: next[1], cost: cost(points, ...next), dw, db};
  }
  // 平均绝对误差，不与半均方代价混用。
  function mae(points, w, b) {
    if(!points.length)throw new RangeError("训练数据为空");
    return points.reduce((s, [x, y]) => s+Math.abs(predict(x, w, b)-y), 0)/points.length;
  }
  // 零方差特征用比例 1 避免除零，标准化结果为零。
  function standardize(values) {
    if(!values.length)throw new RangeError("数据为空");
    const mean = values.reduce((a, b) => a+b, 0)/values.length;
    const variance = values.reduce((s, v) => s+(v-mean)**2, 0)/values.length;
    const scale = Math.sqrt(variance) || 1;
    return {mean, scale, values: values.map(v => (v-mean)/scale)};
  }
  // 按题型判分；数值题允许浮点容差，多选不受选项顺序影响。
  function mark(q, value) {
    if(q.type ==="n")return value !==null && value !==undefined && String(value).trim() !=="" && Number.isFinite(Number(value)) && Math.abs(Number(value)-q.answer)<=1e-8*Math.max(1, Math.abs(q.answer));
    if(q.type ==="f")return q.answer.some(a => String(value).trim().toLowerCase() ===a.trim().toLowerCase());
    if(q.type ==="m")return Array.isArray(value) && JSON.stringify([...new Set(value)].sort((a, b) => a-b)) ===JSON.stringify(q.answer);
    if(q.type ==="o" || q.type ==="p")return JSON.stringify(value) ===JSON.stringify(q.answer);
    return value ===q.answer;
  }
  // 对称协方差矩阵使用雅可比旋转求特征向量，无须外部计算服务。
  function pca2(rows) {
    if(rows.length<2 || rows[0].length<2)throw new RangeError("至少需要两条多特征记录");
    const n = rows.length, d = rows[0].length;
    if(rows.some(r => r.length !==d || r.some(v => !Number.isFinite(v))))throw new RangeError("特征矩阵无效");
    const cols = Array.from({length: d}, (_, j) => standardize(rows.map(r => r[j])).values);
    const a = Array.from({length: d}, (_, i) => Array.from({length: d}, (_, j) => cols[i].reduce((sum, v, k) => sum+v*cols[j][k], 0)/(n-1)));
    const v = Array.from({length: d}, (_, i) => Array.from({length: d}, (_, j) => Number(i ===j)));
    for(let it = 0; it<80*d*d; it++) {
      let p = 0, q = 1;
      for(let i = 0; i<d; i++)for(let j = i+1; j<d; j++)if(Math.abs(a[i][j])>Math.abs(a[p][q])) {
        p = i;
        q = j;
      }
      if(Math.abs(a[p][q])<1e-12)break;
      const phi = .5*Math.atan2(2*a[p][q], a[q][q]-a[p][p]), c = Math.cos(phi), s = Math.sin(phi), app = a[p][p], aqq = a[q][q], apq = a[p][q];
      for(let k = 0; k<d; k++)if(k !==p && k !==q) {
        const kp = a[k][p], kq = a[k][q];
        a[k][p] = a[p][k] = c*kp-s*kq;
        a[k][q] = a[q][k] = s*kp+c*kq;
      }
      a[p][p] = c*c*app-2*s*c*apq+s*s*aqq;
      a[q][q] = s*s*app+2*s*c*apq+c*c*aqq;
      a[p][q] = a[q][p] = 0;
      for(let k = 0; k<d; k++) {
        const kp = v[k][p], kq = v[k][q];
        v[k][p] = c*kp-s*kq;
        v[k][q] = s*kp+c*kq;
      }
    }
    // 按特征值从大到小排序，取前两个正交方向完成投影。
    const eig = Array.from({length: d}, (_, i) => ({lambda: Math.max(0, a[i][i]), vector: v.map(r => r[i])})).sort((a, b) => b.lambda-a.lambda),
      total = eig.reduce((s, e) => s+e.lambda, 0);
    const coords = rows.map((_, i) => eig.slice(0, 2).map(e => e.vector.reduce((sum, x, j) => sum+x*cols[j][i], 0)));
    return {coords, ratio: total?(eig[0].lambda+eig[1].lambda)/total: 0};
  }
  const api = {predict, cost, gradient, step, mae, standardize, mark, pca2};
  if(typeof module !=="undefined")module.exports = api; else root.Science = api;
})(typeof window ==="undefined"?globalThis: window);
