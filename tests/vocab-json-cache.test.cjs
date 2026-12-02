const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { fetchVocabJson } = loadTs('src/lib/vocab/json-cache.ts');

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

function storage() {
  const store = new Map();
  const cache = {
    match: async (url) => store.get(url)?.clone(),
    put: async (url, response) => { store.set(url, response); },
  };
  return { store, storage: { open: async () => cache } };
}

test('成功词书写入缓存，断网时读取缓存', async () => {
  const { store, storage: cacheStorage } = storage();
  let calls = 0;
  global.fetch = async () => {
    calls += 1;
    return { ok: true, json: async () => ({ books: ['core'] }) };
  };
  const url = '/Gaokao-Academic-Resources/data/vocab/books.json';
  assert.deepEqual(await fetchVocabJson(url, undefined, cacheStorage), { books: ['core'] });
  assert(store.has(url));
  global.fetch = async () => { throw new Error('offline'); };
  assert.deepEqual(await fetchVocabJson(url, undefined, cacheStorage), { books: ['core'] });
  assert.equal(calls, 1);
});

test('网络与缓存都不可用时保留原始错误', async () => {
  const { storage: cacheStorage } = storage();
  global.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(fetchVocabJson('/missing.json', undefined, cacheStorage), /offline/);
});

test('取消请求不会被旧缓存吞掉', async () => {
  const { store, storage: cacheStorage } = storage();
  store.set('/cached.json', new Response('{"cached":true}'));
  global.fetch = async () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  };
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(fetchVocabJson('/cached.json', controller.signal, cacheStorage), (error) => error.name === 'AbortError');
});
