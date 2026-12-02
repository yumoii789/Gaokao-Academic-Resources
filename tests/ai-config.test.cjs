const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const {
  DEFAULT_CONFIG, loadAiConfig, fetchModelList, isUsableCustomProvider, localDay, getUsage, checkRateLimit, recordUsage,
  saveAiConfig, trackVisit, getVisitStats, resetVisitStats,
} = loadTs('src/lib/ai-config.ts');
const { streamTutor } = loadTs('src/lib/ai.ts');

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
  delete global.fetch;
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

test('损坏自定义provider被规范化且不会传播异常models', () => {
  mockStorage().set('xiaomo-ai-config-v1', JSON.stringify({
    customProvider: { baseUrl: ' https://api.example.com ', models: 'bad', selectedModel: 'missing', apiKey: 123 },
    includeImages: 'yes', maxPerDay: null,
  }));
  const config = loadAiConfig();
  assert.equal(config.includeImages, false);
  assert.equal(config.maxPerDay, 50);
  assert.equal(config.customProvider.baseUrl, 'https://api.example.com');
  assert.equal(config.customProvider.apiKey, '');
  assert.deepEqual(config.customProvider.models, []);
  assert.equal(config.customProvider.selectedModel, '');
});

test('模型列表过滤重复无效项并回退选中模型', () => {
  mockStorage().set('xiaomo-ai-config-v1', JSON.stringify({
    customProvider: { baseUrl: 'https://api.example.com', models: ['a', 'a', 1, 'b'], selectedModel: 'missing', apiKey: 'secret' },
    includeImages: true, maxPerDay: 10.9,
  }));
  const config = loadAiConfig();
  assert.deepEqual(config.customProvider.models, ['a', 'b']);
  assert.equal(config.customProvider.selectedModel, 'a');
  assert.equal(config.customProvider.apiKey, 'secret');
  assert.equal(config.includeImages, true);
  assert.equal(config.maxPerDay, 10);
});

test('baseUrl仅允许HTTPS或本机HTTP以阻止密钥明文外发', () => {
  const cases = [
    ['http://api.example.com', ''],
    ['javascript:alert(1)', ''],
    ['not-a-url', ''],
    ['https://api.example.com', 'https://api.example.com'],
    ['http://localhost:8080', 'http://localhost:8080'],
    ['http://127.0.0.1:8080', 'http://127.0.0.1:8080'],
  ];
  for (const [baseUrl, expected] of cases) {
    mockStorage().set('xiaomo-ai-config-v1', JSON.stringify({ customProvider: { baseUrl, models: ['a'] } }));
    assert.equal(loadAiConfig().customProvider.baseUrl, expected, baseUrl);
  }
});

test('无效自定义服务不会抢占内置通道', async () => {
  const storage = mockStorage();
  storage.set('xiaomo-ai-config-v1', JSON.stringify({
    customProvider: { baseUrl: 'http://api.example.com', models: ['a'], selectedModel: 'a', apiKey: 'secret' },
  }));
  const config = loadAiConfig();
  assert.equal(isUsableCustomProvider(config.customProvider), false);
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    const chunks = ['data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n'];
    let read = false;
    return {
      ok: true,
      body: { getReader: () => ({
        read: async () => read ? { done: true, value: undefined } : (read = true, { done: false, value: new TextEncoder().encode(chunks[0]) }),
      }) },
    };
  };
  const text = await streamTutor([{ role: 'user', content: 'hello' }], () => {}, new AbortController().signal);
  assert.equal(text, 'ok');
  assert(calls.some((url) => url.includes('text.pollinations.ai/openai')));
  assert(!calls.some((url) => url.includes('api.example.com/chat/completions')));
});

test('模型列表请求在无效协议地址下零网络调用', async () => {
  mockStorage();
  let called = false;
  global.fetch = async () => { called = true; throw new Error('should not fetch'); };
  await assert.rejects(fetchModelList('http://api.example.com', 'secret'), /仅支持 HTTPS/);
  assert.equal(called, false);
});

test('合法HTTPS模型列表请求保留路径与鉴权', async () => {
  mockStorage();
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return { ok: true, json: async () => ({ data: [{ id: 'a' }, { id: 'b' }] }) };
  };
  const models = await fetchModelList('https://api.example.com/v1/', 'secret');
  assert.deepEqual(models, ['a', 'b']);
  assert.equal(calls[0].url, 'https://api.example.com/v1/models');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer secret');
});

test('本机HTTP模型列表允许无鉴权开发调用', async () => {
  mockStorage();
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return { ok: true, json: async () => ({ data: [{ id: 'local-model' }] }) };
  };
  const models = await fetchModelList('http://localhost:8080', '');
  assert.deepEqual(models, ['local-model']);
  assert.equal(calls[0].url, 'http://localhost:8080/models');
  assert.equal(calls[0].init.headers, undefined);
});

test('合法BYOK配置使用自定义端点与Bearer鉴权', async () => {
  const storage = mockStorage();
  storage.set('xiaomo-ai-config-v1', JSON.stringify({
    customProvider: { baseUrl: 'https://api.example.com/v1', models: ['a'], selectedModel: 'a', apiKey: 'secret' },
  }));
  assert.equal(isUsableCustomProvider(loadAiConfig().customProvider), true);
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const chunks = ['data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n'];
    let read = false;
    return {
      ok: true,
      body: { getReader: () => ({
        read: async () => read ? { done: true, value: undefined } : (read = true, { done: false, value: new TextEncoder().encode(chunks[0]) }),
      }) },
    };
  };
  const text = await streamTutor([{ role: 'user', content: 'hello' }], () => {}, new AbortController().signal);
  assert.equal(text, 'ok');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.example.com/v1/chat/completions');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer secret');
  assert.equal(JSON.parse(calls[0].init.body).model, 'a');
  assert(!calls[0].url.includes('pollinations.ai'));
});

test('SSE分块与无换行尾帧都能完整解析', async () => {
  const storage = mockStorage();
  storage.set('xiaomo-ai-config-v1', JSON.stringify({
    customProvider: { baseUrl: 'https://api.example.com/v1', models: ['a'], selectedModel: 'a', apiKey: 'secret' },
  }));
  const chunks = [
    'data: {"choices":[{"delta":{"content":"A"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"B"}}]}',
  ];
  global.fetch = async () => {
    let index = 0;
    const reader = {
      read: async () => index < chunks.length
        ? { done: false, value: new TextEncoder().encode(chunks[index++]) }
        : { done: true, value: undefined },
    };
    return { ok: true, body: { getReader: () => reader } };
  };
  const updates = [];
  const text = await streamTutor([{ role: 'user', content: 'hello' }], value => updates.push(value), new AbortController().signal);
  assert.equal(text, 'AB');
  assert.deepEqual(updates, ['A', 'AB']);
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
