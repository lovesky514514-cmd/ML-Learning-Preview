// 单样本、双权重、ReLU 隐层：每个显示值都来自同一次计算。
export const X = 2, Y = 6, RATE = .05;
export function evaluate(w1: number, w2: number) {
  const z = X*w1, h = Math.max(0,z), pred = w2*h, error = pred-Y;
  const loss = error*error/2;
  const g2 = error*h, g1 = error*w2*(z>0?1:0)*X;
  return {w1,w2,z,h,pred,error,loss,g1,g2};
}
export function update(w1:number,w2:number,rate=RATE){
  const s=evaluate(w1,w2);
  return evaluate(w1-rate*s.g1,w2-rate*s.g2);
}
export const initial=evaluate(1,1),first=update(1,1),second=update(first.w1,first.w2);
export const fmt=(v:number,d=2)=>String(Number(v.toFixed(d)));
export const beats=[
  [0,10,"网络猜错了，它怎么知道该改哪里的权重？我们用一条样本：特征等于二，真实目标是六。"],
  [10,21,"先走一遍前向计算。输入二乘以权重一，得到二；经过 ReLU 仍是二。再乘第二个权重，预测也是二。"],
  [21,32,"预测二，真实值六，误差是负四。半平方损失等于八。损失只告诉我们错了多少，还没有告诉我们该怎么改。"],
  [32,43,"先问最靠近损失的那个量：预测值变一点，损失变多少？对半平方损失求导，得到预测减去真实值，也就是负四。"],
  [43,56,"现在往回看第二个权重。预测等于它乘以隐藏层输出，因此局部导数是二。两段导数相乘，第二个权重的梯度就是负八。"],
  [56,70,"第一个权重更远。梯度还要穿过第二个权重和 ReLU。这里 ReLU 的输入为正，导数是一。四段导数相乘，得到的梯度也恰好是负八。"],
  [70,83,"两个梯度都已算完，注意它们使用同一组旧权重。学习率取零点零五，用旧权重减去学习率乘梯度，两个权重同时增至一点四。"],
  [83,96,"用新权重再走一次前向计算。隐藏层输出变为二点八，预测变为三点九二。损失已经从八降到约二点一六。"],
  [96,108,"继续重新计算梯度，再更新一次。看，预测点逼近真实点，损失又降低了。这只是这个样本上的结果，并不意味着模型已经学会所有数据。"],
  [108,118,"记住这个循环：前向计算得到预测与损失，反向传播计算梯度，梯度下降更新参数。反向传播本身不是参数更新。"]
] as const;
export const DURATION=beats.at(-1)![1];
