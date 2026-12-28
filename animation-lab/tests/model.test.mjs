import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, update, initial, first, second} from '../src/model.ts';
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
test('教学样本前向、反向与同步更新',()=>{
 close(initial.pred,2);close(initial.loss,8);close(initial.g1,-8);close(initial.g2,-8);
 close(first.w1,1.4);close(first.w2,1.4);close(first.pred,3.92);close(first.loss,2.1632);
 close(second.w1,1.6912);close(second.w2,1.6912);assert.ok(second.loss<first.loss);
});
test('解析梯度与数值差分一致（避开 ReLU 不可导点）',()=>{
 const e=1e-5;
 for(const [a,b] of [[1,1],[1.4,.8],[2,-.7],[-1,1]]){
  const s=evaluate(a,b);
  close(s.g1,(evaluate(a+e,b).loss-evaluate(a-e,b).loss)/(2*e));
  close(s.g2,(evaluate(a,b+e).loss-evaluate(a,b-e).loss)/(2*e));
  const q=update(a,b);close(q.w1,a-.05*s.g1);close(q.w2,b-.05*s.g2);
 }
});
