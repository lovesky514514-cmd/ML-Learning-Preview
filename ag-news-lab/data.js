// 只从原数据集接口读取；仓库中不保存新闻正文。
const ENDPOINT = 'https://datasets-server.huggingface.co/rows';
const DATASET = 'fancyzhx/ag_news';
const SIZES = { train: 120000, test: 7600 };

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

async function fetchBatch(split, offset, signal) {
  const params = new URLSearchParams({ dataset: DATASET, config: 'default', split, offset: String(offset), length: '100' });
  const response = await fetch(`${ENDPOINT}?${params}`, { signal });
  if (!response.ok) throw new Error(`数据服务返回 HTTP ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.rows)) throw new Error('数据服务未返回有效行');
  return payload.rows;
}

export async function loadBalanced(split, total, onProgress, signal) {
  const size = SIZES[split];
  if (!size || !Number.isInteger(total) || total % 4) throw new Error('无效的数据抽样参数');
  const quota = total / 4;
  const buckets = [[], [], [], []];
  const seen = new Set();
  const offsets = new Set();
  const rng = random(split === 'train' ? 1919 : 7171);
  const maxCalls = Math.max(18, Math.ceil(total / 60) + 12);

  for (let call = 0; call < maxCalls; call++) {
    if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
    let offset;
    // 先覆盖数据集各区段，再按固定随机种子补齐各类。
    do {
      const segment = call < 8 ? call : Math.floor(rng() * 8);
      offset = Math.min(size - 100, Math.floor((segment + rng()) * size / 8 / 100) * 100);
    } while (offsets.has(offset));
    offsets.add(offset);

    const batch = await fetchBatch(split, offset, signal);
    for (const item of batch) {
      const { text, label } = item.row || {};
      if (!Number.isInteger(label) || label < 0 || label > 3 || typeof text !== 'string' || !text.trim()) continue;
      if (!seen.has(item.row_idx) && buckets[label].length < quota) {
        seen.add(item.row_idx);
        buckets[label].push({ text, label, sourceIndex: item.row_idx });
      }
    }
    const collected = buckets.reduce((sum, group) => sum + group.length, 0);
    onProgress?.({ split, collected, total, calls: call + 1 });
    if (collected === total) {
      const result = buckets.flat();
      const shuffle = random(split === 'train' ? 4343 : 8989);
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(shuffle() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }
  }
  throw new Error('未能抽取足够的四类样本，请减小样本量后重试');
}
