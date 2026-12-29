// 小型文本分类器：词与相邻词对的特征散列 + 多类 softmax 回归。
export const LABELS = ['世界', '体育', '商业', '科技'];
export const FEATURE_COUNT = 8192;

function hash(word) {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) {
    h ^= word.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function features(text) {
  const words = (text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?|\d+/g) || []).slice(0, 140);
  const counts = new Map();
  for (let i = 0; i < words.length; i++) {
    const tokens = ['w:' + words[i]];
    if (i) tokens.push('b:' + words[i - 1] + '_' + words[i]);
    for (const token of tokens) {
      const index = hash(token) % FEATURE_COUNT;
      counts.set(index, (counts.get(index) || 0) + 1);
    }
  }
  const norm = Math.sqrt([...counts.values()].reduce((sum, count) => sum + count * count, 0)) || 1;
  return [...counts].map(([index, count]) => [index, count / norm]);
}

export function createModel() {
  return { weights: Array.from({ length: 4 }, () => new Float32Array(FEATURE_COUNT)), bias: new Float32Array(4) };
}

export function scores(model, vector) {
  const raw = new Float64Array(4);
  for (let c = 0; c < 4; c++) {
    let value = model.bias[c];
    for (const [index, strength] of vector) value += model.weights[c][index] * strength;
    raw[c] = value;
  }
  const peak = Math.max(...raw);
  const exp = Array.from(raw, value => Math.exp(value - peak));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.map(value => value / total);
}

export function predict(model, text) {
  const probabilities = scores(model, features(text));
  return { label: probabilities.indexOf(Math.max(...probabilities)), probabilities };
}

export function prepare(rows) {
  return rows.map(({ text, label }) => ({ text, label, vector: features(text) }));
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function trainEpoch(model, rows, rate, decay, epoch) {
  const order = rows.map((_, i) => i);
  const rng = random(2026 + epoch);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let loss = 0;
  for (const index of order) {
    const { vector, label } = rows[index];
    const probabilities = scores(model, vector);
    loss -= Math.log(Math.max(probabilities[label], 1e-12));
    for (let c = 0; c < 4; c++) {
      const error = probabilities[c] - Number(c === label);
      model.bias[c] -= rate * error;
      for (const [feature, strength] of vector) {
        const w = model.weights[c][feature];
        model.weights[c][feature] = w - rate * (error * strength + decay * w);
      }
    }
  }
  return loss / rows.length;
}

export function evaluate(model, rows) {
  const matrix = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const mistakes = [];
  let correct = 0;
  for (const row of rows) {
    const probabilities = scores(model, row.vector);
    const predicted = probabilities.indexOf(Math.max(...probabilities));
    matrix[row.label][predicted]++;
    if (predicted === row.label) correct++;
    else if (mistakes.length < 8) mistakes.push({ text: row.text, actual: row.label, predicted });
  }
  return { accuracy: correct / rows.length, correct, total: rows.length, matrix, mistakes };
}
