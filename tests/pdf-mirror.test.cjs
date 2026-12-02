const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { pdfMirrorCandidates, probeFirstMirror } = loadTs('src/lib/pdf-mirror.ts');

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

function makeResponse(ok, content = '%PDF', contentType = 'application/pdf') {
  const bytes = new TextEncoder().encode(content);
  return {
    ok,
    headers: { get: () => contentType },
    body: {
      getReader: () => ({
        read: async () => ({ done: false, value: bytes }),
        cancel: async () => undefined,
      }),
    },
  };
}

function mockNetwork(behavior) {
  const calls = [];
  const signals = new Map();
  global.fetch = (url, init = {}) => new Promise((resolve, reject) => {
    calls.push({ url, method: init.method || 'GET' });
    signals.set(url, init.signal);
    let timer;
    const onAbort = () => {
      clearTimeout(timer);
      const error = new Error('aborted');
      error.name = 'AbortError';
      reject(error);
    };
    if (init.signal?.aborted) return onAbort();
    init.signal?.addEventListener('abort', onAbort, { once: true });
    const result = behavior(url, init);
    timer = setTimeout(() => {
      init.signal?.removeEventListener('abort', onAbort);
      resolve(makeResponse(result.ok, result.body, result.contentType));
    }, result.delay);
  });
  return { calls, signals };
}

test('候选路径编码正确，最快源返回并中止其他探测', async () => {
  const { calls, signals } = mockNetwork((url, init) => ({
    delay: url.includes('fastly') ? 20 : 5000,
    ok: url.includes('fastly') && init.method !== 'HEAD',
  }));
  const candidates = pdfMirrorCandidates('owner/repo', 'dir/a b#c.pdf');
  assert(candidates[0].includes('a%20b%23c.pdf'));
  const started = Date.now();
  const winner = await probeFirstMirror(candidates);
  assert.equal(winner, candidates[1]);
  assert(Date.now() - started < 1000);
  assert.equal(calls.filter((call) => call.method === 'HEAD').length, 4);
  assert(signals.get(candidates[0]).aborted);
  assert(signals.get(candidates[2]).aborted);
  assert(signals.get(candidates[3]).aborted);
});

test('全失败、空候选与外部取消均安全返回', async () => {
  const { signals } = mockNetwork((url) => ({ delay: url.includes('fail') ? 0 : 5000, ok: false }));
  assert.equal(await probeFirstMirror(['https://fail.one', 'https://fail.two']), null);
  assert.equal(await probeFirstMirror([]), null);
  const parent = new AbortController();
  const pending = probeFirstMirror(['https://hang.one', 'https://hang.two'], parent.signal);
  setTimeout(() => parent.abort(), 20);
  assert.equal(await pending, null);
  assert(signals.get('https://hang.one').aborted);
  assert(signals.get('https://hang.two').aborted);
});

test('HTTP 200的HTML错误页不会被当成PDF', async () => {
  global.fetch = async (url) => url.includes('bad.example')
    ? makeResponse(true, '<html>error</html>', 'text/html')
    : makeResponse(true, '%PDF', 'application/pdf');
  const winner = await probeFirstMirror(['https://bad.example', 'https://good.example']);
  assert.equal(winner, 'https://good.example');
});

test('真实HTTP流中只接受PDF魔数并拒绝HTML', () => {
  const result = require('node:child_process').spawnSync(process.execPath, ['scripts/test/pdf-http-fixture.cjs'], {
    cwd: process.cwd(), encoding: 'utf8', timeout: 15000,
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert(result.stdout.includes('REAL_HTTP_PDF_TEST=PASS'));
});
