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
