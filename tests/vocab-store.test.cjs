const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const {
  QUIZ_KEY, QUEUE_KEY, DEFAULT_RATIO, emptyStore, loadQuizStore, saveQuizStore,
  loadQueue, saveQueue, clearQueue, applyAnswer, countToday,
} = loadTs('src/lib/vocab/store.ts');
const { buildQueue } = loadTs('src/lib/vocab/engine.ts');

function mockStorage() {
  const data = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
    },
  };
  return data;
}

test('无window与损坏JSON均返回默认设置', () => {
  delete global.window;
  assert.deepEqual(loadQuizStore(), emptyStore());
  mockStorage().set(QUIZ_KEY, '{broken');
  assert.deepEqual(loadQuizStore(), emptyStore());
  assert.deepEqual(DEFAULT_RATIO, { correct: 10, wrong: 25, unseen: 65 });
});

test('设置权重被清洗且无效答题记录被忽略', () => {
  const storage = mockStorage();
  storage.set(QUIZ_KEY, JSON.stringify({
    settings: { ratio: { correct: -10, wrong: 150, unseen: 20.5 }, book: '高考高频核心词', lastMode: 'spell' },
    records: {
      valid: { status: 'correct', chosen: 'A', at: 123, mode: 'en2zh' },
      invalid: { status: 'unknown', chosen: 'B', at: 456, mode: 'en2zh' },
    },
  }));
  const store = loadQuizStore();
  assert.deepEqual(store.settings.ratio, { correct: 0, wrong: 100, unseen: 21 });
  assert.equal(store.settings.book, '高考高频核心词');
  assert.equal(store.settings.lastMode, 'spell');
  assert.deepEqual(Object.keys(store.records), ['valid']);
  saveQuizStore(store);
  assert.equal(JSON.parse(storage.get(QUIZ_KEY)).settings.book, '高考高频核心词');
});

test('队列可保存恢复并清空，非字符串项目被过滤', () => {
  const storage = mockStorage();
  saveQueue({ mode: 'en2zh', size: 2, items: ['en2zh:a', 42, 'en2zh:b'], pos: -3 });
  assert.deepEqual(loadQueue(), { mode: 'en2zh', size: 2, items: ['en2zh:a', 'en2zh:b'], pos: 0 });
  clearQueue();
  assert.equal(loadQueue(), null);
  assert.equal(storage.has(QUEUE_KEY), false);
});

test('答题记录与今日计数使用本地日界', () => {
  const now = new Date(2026, 10, 30, 12, 0, 0).getTime();
  const start = new Date(2026, 10, 30).getTime();
  const store = applyAnswer(emptyStore(), 'en2zh:a', 'correct', '答案', 'en2zh');
  assert.equal(store.records['en2zh:a'].status, 'correct');
  assert.equal(store.records['en2zh:a'].chosen, '答案');
  const records = {
    today: { at: start, status: 'correct' },
    yesterday: { at: start - 1, status: 'wrong' },
  };
  assert.equal(countToday(records, now), 1);
});

test('全错题权重下最久未复习者优先且队列不重复', () => {
  const queue = buildQueue({
    mode: 'en2zh',
    candidateIds: ['newer', 'older', 'correct'],
    records: {
      newer: { status: 'wrong', at: 200 },
      older: { status: 'wrong', at: 100 },
      correct: { status: 'correct', at: 50 },
    },
    ratio: { correct: 0, wrong: 100, unseen: 0 },
    size: 2,
  });
  assert.deepEqual(queue.items, ['older', 'newer']);
  assert.equal(new Set(queue.items).size, queue.items.length);
});
