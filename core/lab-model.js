(function(root){
  const steps={
    fit:[["chart","移动散点","拖动任意蓝色观测点，直到它明显改变位置。"],["w","调节斜率","拖动斜率滑块，观察预测线和残差。"],["fit","最小二乘拟合","点击自动拟合，观察代价下降。"]],
    surface:[["chart","旋转代价曲面","按住三维图拖动，真实改变观察角度。"],["w","移动参数点","改变斜率，观察橙点沿曲面移动。"],["fit","寻找最小值","点击自动拟合，让参数点移动到谷底。"]],
    train:[["step","训练一次","点击训练一步，查看迭代 1 的代价值。"],["rate","调整学习率","移动学习率滑块，改变下一次更新幅度。"],["train","连续训练","启动训练，在真实迭代发生后完成引导。"]],
    plane:[["chart","旋转三维数据","拖动观察不同方向的预测平面。"],["w1","改变第一特征权重","移动 w₁，查看平面倾斜。"],["w2","改变第二特征权重","移动 w₂，查看另一方向的倾斜。"],["selected","选择观测点","选择另一个观测点。"],["obs","改变目标值","拖动实测目标值，观察该点与平面的残差。"]],
    lift:[["top","从二维观察","点击俯视，观察内外两圈的二维分布。"],["lift","进行升维","点击升维演示，等待新特征生成并观察三维分布。"],["threshold","调节分离阈值","改变分离平面的高度，比较分类正确率。"]],
    projection:[["ax","切换横轴","从下拉框选取其他有效特征。"],["ay","切换纵轴","选择另一个有效特征，比较点群。"],["pca","主成分投影","打开 PCA，观察四个特征的联合投影。"]]
  };
  const scripts=Object.fromEntries(Object.entries(steps).map(([k,v])=>[k,v.map(([target,title,text])=>({target,title,text}))]));
  const knowledge={
    fit:["J = Σ(ŷ − y)² / (2m)","残差 e = y − ŷ；残差平方图中每个柱子的高度与 e² 成正比，不受坐标轴像素比例干扰。"],
    surface:["J(w,b) = Σ(wx + b − y)² / (2m)","曲面高度为代价，橙点是当前参数。谷底对应最小二乘解。"],
    train:["w ← w − α·∂J/∂w；b ← b − α·∂J/∂b","每次同时使用更新前的两个梯度。学习率过大可能导致代价上升。"],
    plane:["ŷ = w₁x₁ + w₂x₂ + b","两个特征共同决定预测值。红线表示实测值与预测平面之间的纵向残差。"],
    lift:["φ(x₁,x₂) = x₁² + x₂²","内外两圈升维后具有不同的 φ。水平方向的分离平面 φ = 阈值相当于原空间中的圆。"],
    projection:["PC = Xₛ V；Xₛ 为标准化矩阵","坐标投影只保留两个所选特征；PCA 用全部特征的线性组合保留最大方差。"]
  };
  const fresh=()=>[[1,2],[2,4],[3,4.8],[4,7],[5,8.5]];
  const planePoints=()=>Array.from({length:20},(_,i)=>{const x=(i%5-2)*1.15+.13*Math.sin(i*2),z=(Math.floor(i/5)-1.5)*1.55+.15*Math.cos(i*3);return [x,z,1.35*x+.7*z+2+Math.sin(i*4)*.65];});
  const residualSquares=(points,w,b)=>points.map(([x,y])=>(y-w*x-b)**2);
  function iterationTicks(n){const step=Math.max(1,Math.ceil(n/6)),max=Math.max(6,Math.ceil((n+1)/step)*step);return Array.from({length:Math.floor(max/step)+1},(_,i)=>i*step);}
  function leastSquares(points){const m=points.length,mx=points.reduce((s,p)=>s+p[0],0)/m,my=points.reduce((s,p)=>s+p[1],0)/m,d=points.reduce((s,p)=>s+(p[0]-mx)**2,0);if(d<1e-10)return null;const w=points.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/d;return {w,b:my-w*mx};}
  const api={scripts,knowledge,fresh,planePoints,residualSquares,iterationTicks,leastSquares};if(typeof module!=="undefined")module.exports=api;else root.LabModel=api;
})(typeof window==="undefined"?globalThis:window);
