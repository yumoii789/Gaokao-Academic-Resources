const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const {
  DEFAULT_CONFIG, localDay, getUsage, checkRateLimit, recordUsage,
  saveAiConfig, trackVisit, getVisitStats, resetVisitStats,
} = loadTs('src/lib/ai-config.ts');

const USAGE_KEY = 'xiaomo-ai-usage-v1';
const VISIT_KEY = 'xiaomo-visit-stats-v1';
const originalTz = process.env.TZ;

function mockStorage() {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
  global.window = { localStorage: storage, sessionStorage: storage };
  global.localStorage = storage;
  global.sessionStorage = storage;
  return data;
}

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
  delete global.window;
  delete global.localStorage;
  delete global.sessionStorage;
});

test('本机日期按本地日界而非UTC计算', () => {
  process.env.TZ = 'Asia/Shanghai';
  const instant = new Date('2026-11-30T16:30:00.000Z');
  assert.equal(instant.toISOString().slice(0, 10), '2026-11-30');
  assert.equal(localDay(instant), '2026-12-01');
});

test('损坏计数被清洗且不能绕过本机限流', () => {
  mockStorage().set(USAGE_KEY, JSON.stringify({ date: localDay(new Date()), count: 'invalid' }));
  assert.equal(getUsage().count, 0);
  mockStorage().set(USAGE_KEY, JSON.stringify({ date: localDay(new Date()), count: 1 }));
  saveAiConfig({ ...DEFAULT_CONFIG, maxPerDay: 1 });
  assert.throws(() => checkRateLimit(), /已达上限/);
});

test('成功调用累加一次，跨日期旧计数自动归零', () => {
  mockStorage().set(USAGE_KEY, JSON.stringify({ date: '2000-01-01', count: 99 }));
  recordUsage();
  const usage = getUsage();
  assert.equal(usage.count, 1);
  assert.equal(JSON.parse(global.localStorage.getItem(USAGE_KEY)).count, 1);
});

test('访客统计按会话去重并可重置', () => {
  mockStorage();
  trackVisit();
  trackVisit();
  assert.equal(getVisitStats().pv, 1);
  assert.equal(getVisitStats().days, 1);
  resetVisitStats();
  assert.deepEqual(getVisitStats(), { pv: 0, firstVisit: '', days: 0 });
});
