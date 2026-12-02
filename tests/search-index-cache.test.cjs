const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const {
  loadSearchIndexWithCache, readCachedSearchIndex, clearSearchIndexMemoryCache, isSearchIndexPayload,
  SEARCH_INDEX_URL, SEARCH_INDEX_VERSION_URL,
} = loadTs('src/lib/search-index-cache.ts');

const VERSION = 'a'.repeat(64);
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  clearSearchIndexMemoryCache();
});

function jsonResponse(body, ok = true) {
  return { ok, status: ok ? 200 : 503, json: async () => body };
}

function mockNetwork({ version = VERSION, data = { value: 'network' }, failVersion = false } = {}) {
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url, cache: init.cache });
    if (url === SEARCH_INDEX_VERSION_URL) {
      return failVersion ? jsonResponse({}, false) : jsonResponse({ schemaVersion: 1, sha256: version, bytes: 1 });
    }
    if (url === SEARCH_INDEX_URL) return jsonResponse(data);
    throw new Error('unexpected URL: ' + url);
  };
  return calls;
}

function memoryStorage() {
  const store = new Map();
  const cache = {
    match: async (url) => store.get(url)?.clone(),
    put: async (url, response) => { store.set(url, response); },
    delete: async (url) => store.delete(url),
  };
  return { store, storage: { open: async () => cache } };
}

test('索引结构守卫拒绝不完整或错误字段', () => {
  assert.equal(isSearchIndexPayload({ papers: [], items: [] }), true);
  assert.equal(isSearchIndexPayload({ papers: 'bad', items: [] }), false);
  assert.equal(isSearchIndexPayload({ papers: [], items: [['bad']] }), false);
  assert.equal(isSearchIndexPayload({ papers: [{ id: 1 }], items: [] }), false);
});

test('离线时可直接读取上次有效缓存且不发起网络请求', async () => {
  const { store, storage } = memoryStorage();
  store.set(SEARCH_INDEX_URL, new Response(JSON.stringify({ papers: [], items: [] })));
  let called = false;
  global.fetch = async () => { called = true; throw new Error('offline'); };
  assert.deepEqual(await readCachedSearchIndex(storage), { papers: [], items: [] });
  assert.equal(called, false);
});

test('无Cache API时重复加载只下载一次索引', async () => {
  const calls = mockNetwork({ data: { value: 'memory' } });
  const first = await loadSearchIndexWithCache();
  const second = await loadSearchIndexWithCache();
  assert.deepEqual(first, { value: 'memory' });
  assert.deepEqual(second, { value: 'memory' });
  assert.equal(calls.filter((call) => call.url === SEARCH_INDEX_URL).length, 1);
  assert.equal(calls.filter((call) => call.url === SEARCH_INDEX_VERSION_URL).length, 2);
  assert.equal(calls[0].cache, 'no-store');
});

test('相同版本的Cache Storage命中不下载大索引', async () => {
  const { storage } = memoryStorage();
  const cache = await storage.open();
  cache.put(SEARCH_INDEX_URL, new Response(JSON.stringify({ value: 'cached' }), {
    headers: { 'x-search-index-version': VERSION },
  }));
  const calls = mockNetwork({ data: { value: 'network' } });
  const data = await loadSearchIndexWithCache(undefined, storage);
  assert.deepEqual(data, { value: 'cached' });
  assert.equal(calls.filter((call) => call.url === SEARCH_INDEX_URL).length, 0);
});

test('结构损坏的缓存会删除并回源，坏网络数据不会写入缓存', async () => {
  const { store, storage } = memoryStorage();
  store.set(SEARCH_INDEX_URL, new Response(JSON.stringify({ papers: 'bad', items: [] }), {
    headers: { 'x-search-index-version': VERSION },
  }));
  mockNetwork({ data: { papers: [], items: [] } });
  const data = await loadSearchIndexWithCache(undefined, storage, isSearchIndexPayload);
  assert.deepEqual(data, { papers: [], items: [] });
  assert(store.get(SEARCH_INDEX_URL));
  clearSearchIndexMemoryCache();
  await assert.rejects(
    loadSearchIndexWithCache(undefined, undefined, () => false),
    /索引内容格式无效/,
  );
});

test('版本变化会丢弃旧缓存并写入新版本', async () => {
  const { store, storage } = memoryStorage();
  store.set(SEARCH_INDEX_URL, new Response(JSON.stringify({ value: 'old' }), {
    headers: { 'x-search-index-version': 'b'.repeat(64) },
  }));
  mockNetwork({ data: { value: 'new' } });
  const data = await loadSearchIndexWithCache(undefined, storage);
  assert.deepEqual(data, { value: 'new' });
  assert.equal(store.get(SEARCH_INDEX_URL).headers.get('x-search-index-version'), VERSION);
});

test('Cache Storage写入失败仍返回网络索引', async () => {
  const storage = {
    open: async () => ({
      match: async () => undefined,
      put: async () => { throw new Error('quota'); },
      delete: async () => true,
    }),
  };
  mockNetwork({ data: { value: 'network' } });
  assert.deepEqual(await loadSearchIndexWithCache(undefined, storage), { value: 'network' });
});

test('版本请求失败不会继续下载大索引', async () => {
  const calls = mockNetwork({ failVersion: true });
  await assert.rejects(loadSearchIndexWithCache(), /索引请求失败/);
  assert.equal(calls.filter((call) => call.url === SEARCH_INDEX_URL).length, 0);
});
