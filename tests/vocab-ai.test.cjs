const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { trimChatHistory, readTranslateUsage, translateWithFallback } = loadTs('src/lib/vocab-ai.ts');

function mockStorage() {
  const data = new Map();
  const localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
  global.window = { localStorage };
  global.localStorage = localStorage;
  return data;
}

const originalWarn = console.warn;

afterEach(() => {
  console.warn = originalWarn;
  delete global.fetch;
  delete global.window;
  delete global.localStorage;
});

test('AI历史保留system与最近10轮并过滤空消息且不修改原数组', () => {
  const messages = [
    { role: 'system', content: '规则' },
    ...Array.from({ length: 25 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: 'm' + index })),
    { role: 'user', content: '   ' },
  ];
  const originalLength = messages.length;
  const trimmed = trimChatHistory(messages);
  assert.equal(messages.length, originalLength);
  assert.equal(trimmed.length, 21);
  assert.equal(trimmed[0].content, '规则');
  assert.equal(trimmed[1].content, 'm5');
  assert.equal(trimmed.at(-1).content, 'm24');
  assert(!trimmed.some((message) => !message.content.trim()));
});

test('零轮次与负数轮次仅保留system而不会带出历史', () => {
  const messages = [
    { role: 'system', content: '规则' },
    { role: 'user', content: '旧问题' },
    { role: 'assistant', content: '旧回答' },
  ];
  assert.deepEqual(trimChatHistory(messages, 0), [{ role: 'system', content: '规则' }]);
  assert.deepEqual(trimChatHistory(messages, -2), [{ role: 'system', content: '规则' }]);
});

test('NaN轮次回退默认10轮而不是带出全部历史', () => {
  const messages = [
    { role: 'system', content: '规则' },
    ...Array.from({ length: 30 }, (_, index) => ({ role: 'user', content: 'm' + index })),
  ];
  const trimmed = trimChatHistory(messages, Number.NaN);
  assert.equal(trimmed.length, 21);
  assert.equal(trimmed[0].content, '规则');
  assert.equal(trimmed[1].content, 'm10');
});

test('MyMemory成功时返回译文并累计本日字符', async () => {
  mockStorage();
  global.fetch = async (url) => {
    assert(String(url).includes('api.mymemory.translated.net'));
    return { ok: true, json: async () => ({ responseData: { translatedText: '你好' }, responseStatus: 200 }) };
  };
  const result = await translateWithFallback('hello', 'en2zh');
  assert.equal(result.text, '你好');
  assert.equal(result.degraded, false);
  assert.equal(readTranslateUsage(), 5);
});

test('中译英使用正确langpair并按中文字符计数', async () => {
  mockStorage();
  let requestedUrl = '';
  global.fetch = async (url) => {
    requestedUrl = String(url);
    return { ok: true, json: async () => ({ responseData: { translatedText: 'hello' }, responseStatus: 200 }) };
  };
  const result = await translateWithFallback('你好', 'zh2en');
  assert.equal(result.text, 'hello');
  assert.equal(result.degraded, false);
  assert(requestedUrl.includes('langpair=zh-CN%7Cen'), requestedUrl);
  assert.equal(readTranslateUsage(), 2);
});

test('MyMemory失败后AI备用通道可流式返回完整译文', async () => {
  mockStorage();
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('api.mymemory.translated.net')) {
      return { ok: false, status: 503, json: async () => ({}) };
    }
    const chunks = [
      'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n\n',
    ];
    let index = 0;
    const reader = {
      read: async () => index < chunks.length
        ? { done: false, value: new TextEncoder().encode(chunks[index++]) }
        : { done: true, value: undefined },
    };
    return { ok: true, body: { getReader: () => reader } };
  };
  const result = await translateWithFallback('hello', 'en2zh');
  assert.equal(result.text, '你好');
  assert.equal(result.provider, 'AI 备用通道');
  assert.equal(result.degraded, true);
  assert.equal(readTranslateUsage(), 0);
  assert(calls.some((url) => url.includes('text.pollinations.ai/openai')));
});

test('MyMemory额度警告正文不得作为译文且不计用量', async () => {
  console.warn = () => {};
  mockStorage();
  global.fetch = async (url) => {
    if (String(url).includes('api.mymemory.translated.net')) {
      return {
        ok: true,
        json: async () => ({
          responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY' },
          responseStatus: 200,
          quotaFinished: true,
        }),
      };
    }
    throw new Error('offline');
  };
  await assert.rejects(translateWithFallback('hello', 'en2zh'), /翻译服务暂不可用，请稍后重试/);
  assert.equal(readTranslateUsage(), 0);
});

test('主通道与AI备用通道均失败时返回统一用户错误且不记用量', async () => {
  console.warn = () => {};
  mockStorage();
  global.fetch = async (url) => {
    if (String(url).includes('api.mymemory.translated.net')) {
      return { ok: false, status: 503, json: async () => ({}) };
    }
    throw new Error('offline');
  };
  await assert.rejects(translateWithFallback('hello', 'en2zh'), /翻译服务暂不可用，请稍后重试/);
  assert.equal(readTranslateUsage(), 0);
});
