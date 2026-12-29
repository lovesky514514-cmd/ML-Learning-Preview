import { LABELS, createModel, evaluate, predict, prepare, trainEpoch } from './model.js';
import { loadBalanced } from './data.js';

const $ = id => document.getElementById(id);
const state = { train: null, test: null, model: null, busy: false, controller: null };
const percent = n => `${(100 * n).toFixed(1)}%`;
const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

function setBusy(busy) {
  state.busy = busy;
  $('load-button').disabled = busy;
  $('train-button').disabled = busy || !state.train;
  $('predict-button').disabled = busy || !state.model;
  for (const id of ['train-count', 'test-count', 'epochs', 'rate', 'decay']) $(id).disabled = busy;
}

function setStep(active) {
  for (const step of ['data', 'train', 'test']) {
    $('step-' + step).classList.toggle('current', step === active);
    $('step-' + step).classList.toggle('done', ['data', 'train', 'test'].indexOf(step) < ['data', 'train', 'test'].indexOf(active));
  }
}

function renderCounts(rows) {
  const counts = LABELS.map((_, i) => rows.filter(row => row.label === i).length);
  $('class-counts').replaceChildren(...counts.map((count, i) => {
    const span = document.createElement('span');
    span.textContent = `${LABELS[i]} ${count}`;
    return span;
  }));
}

function resetResults() {
  state.model = null;
  $('results-panel').hidden = true;
  $('chart-wrap').hidden = true;
  $('prediction-output').hidden = true;
  $('predict-status').textContent = '训练完成后可用';
}

async function loadData() {
  if (state.busy) return;
  state.train = null;
  state.test = null;
  resetResults();
  setStep('data');
  $('data-preview').hidden = true;
  $('data-progress-wrap').hidden = false;
  $('data-progress').style.width = '0%';
  $('data-status').textContent = '正在连接 Hugging Face…';
  $('train-status').textContent = '请先读取数据';
  state.controller = new AbortController();
  setBusy(true);
  try {
    const trainCount = Number($('train-count').value);
    const testCount = Number($('test-count').value);
    const onProgress = ({ split, collected, total, calls }) => {
      const overall = split === 'train' ? 65 * collected / total : 65 + 35 * collected / total;
      $('data-progress').style.width = `${Math.min(overall, 100)}%`;
      $('data-status').textContent = `读取${split === 'train' ? '训练' : '测试'}集 ${collected}/${total} · 已请求 ${calls} 批`;
    };
    state.train = await loadBalanced('train', trainCount, onProgress, state.controller.signal);
    state.test = await loadBalanced('test', testCount, onProgress, state.controller.signal);
    $('data-progress').style.width = '100%';
    $('data-status').textContent = `已读取训练集 ${trainCount} 条、测试集 ${testCount} 条`;
    $('preview-count').textContent = `训练集中的第 ${state.train[0].sourceIndex + 1} 条`;
    $('preview-text').textContent = state.train[0].text;
    renderCounts(state.train);
    $('data-preview').hidden = false;
    $('train-status').textContent = '数据已就绪，可以开始训练';
    setStep('train');
  } catch (error) {
    state.train = null;
    state.test = null;
    $('data-status').textContent = `读取失败：${error.message}。检查网络后重试。`;
  } finally {
    state.controller = null;
    setBusy(false);
  }
}

function drawLoss(losses) {
  const width = 640, height = 150, pad = 16;
  const min = Math.min(...losses), max = Math.max(...losses);
  const range = max - min || 0.01;
  const points = losses.map((value, i) => {
    const x = pad + (width - 2 * pad) * (losses.length === 1 ? 0 : i / (losses.length - 1));
    const y = pad + (height - 2 * pad) * (1 - (value - min) / range);
    return [x, y];
  });
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', points.map(p => p.join(',')).join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#ed613c');
  line.setAttribute('stroke-width', '3.5');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.append(line);
  for (const [x, y] of points) {
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', x); dot.setAttribute('cy', y);
    dot.setAttribute('r', '4'); dot.setAttribute('fill', '#ed613c');
    svg.append(dot);
  }
  $('loss-chart').replaceChildren(svg);
  $('loss-chart').setAttribute('aria-label', `训练损失：${losses.map(v => v.toFixed(3)).join('、')}`);
  $('last-epoch').textContent = `第 ${losses.length} 轮`;
  $('chart-wrap').hidden = false;
}

function renderResults(trainResult, testResult) {
  $('accuracy').textContent = percent(testResult.accuracy);
  $('accuracy-detail').textContent = `${testResult.correct} / ${testResult.total} 条分类正确`;
  $('train-accuracy').textContent = percent(trainResult.accuracy);
  $('result-count').textContent = String(testResult.total);
  const tbody = $('confusion-table').querySelector('tbody');
  tbody.replaceChildren(...testResult.matrix.map((row, i) => {
    const tr = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row'; heading.textContent = LABELS[i]; tr.append(heading);
    for (let c = 0; c < 4; c++) {
      const td = document.createElement('td'); td.textContent = row[c];
      if (i === c) td.className = 'diagonal';
      tr.append(td);
    }
    return tr;
  }));
  $('mistakes').replaceChildren(...testResult.mistakes.slice(0, 3).map(item => {
    const div = document.createElement('div'); div.className = 'mistake';
    const p = document.createElement('p'); p.textContent = item.text;
    const small = document.createElement('small');
    small.textContent = `真实：${LABELS[item.actual]}  →  预测：${LABELS[item.predicted]}`;
    div.append(p, small); return div;
  }));
  $('results-panel').hidden = false;
}

async function train() {
  if (state.busy || !state.train || !state.test) return;
  resetResults();
  setStep('train');
  setBusy(true);
  try {
    const model = createModel();
    const rows = prepare(state.train);
    const testRows = prepare(state.test);
    const epochs = Number($('epochs').value);
    const rate = Number($('rate').value);
    const decay = Number($('decay').value);
    const losses = [];
    await nextFrame();
    for (let epoch = 0; epoch < epochs; epoch++) {
      losses.push(trainEpoch(model, rows, rate, decay, epoch));
      $('train-status').textContent = `第 ${epoch + 1}/${epochs} 轮 · 平均损失 ${losses.at(-1).toFixed(3)}`;
      drawLoss(losses);
      await nextFrame();
    }
    state.model = model;
    renderResults(evaluate(model, rows), evaluate(model, testRows));
    $('train-status').textContent = `训练完成 · ${epochs} 轮 · 最终损失 ${losses.at(-1).toFixed(3)}`;
    $('predict-status').textContent = '输入一条英文新闻，看看模型的判断';
    setStep('test');
    $('results-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    $('train-status').textContent = `训练失败：${error.message}`;
  } finally {
    setBusy(false);
  }
}

function predictInput() {
  if (!state.model) return;
  const text = $('news-input').value.trim();
  if (!/[a-zA-Z]{2,}/.test(text)) {
    $('predict-status').textContent = '请输入英文新闻标题或摘要';
    $('prediction-output').hidden = true;
    return;
  }
  const result = predict(state.model, text);
  $('predicted-label').textContent = `模型预测：${LABELS[result.label]}`;
  $('score-bars').replaceChildren(...result.probabilities.map((value, i) => {
    const line = document.createElement('div'); line.className = 'score-line';
    const name = document.createElement('span'); name.textContent = LABELS[i];
    const track = document.createElement('div'); track.className = 'score-track';
    const bar = document.createElement('span'); bar.style.width = percent(value);
    if (i === result.label) bar.className = 'winner';
    track.append(bar);
    const number = document.createElement('span'); number.textContent = percent(value);
    line.append(name, track, number);
    return line;
  }));
  $('prediction-output').hidden = false;
  $('predict-status').textContent = '预测完成';
}

$('load-button').addEventListener('click', loadData);
$('train-button').addEventListener('click', train);
$('predict-button').addEventListener('click', predictInput);
