const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('搜题版本校验能发现同长度内容篡改', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'search-version-'));
  const index = path.join(dir, 'index.json');
  const version = path.join(dir, 'version.json');
  const run = (extra = []) => spawnSync(process.execPath, [
    'scripts/search/write-search-version.mjs', index, version, ...extra,
  ], { cwd: process.cwd(), encoding: 'utf8' });
  try {
    fs.writeFileSync(index, '[{"ok":true}]');
    assert.equal(run().status, 0);
    assert.equal(run(['--check']).status, 0);
    const raw = fs.readFileSync(index);
    raw[0] = '{'.charCodeAt(0);
    fs.writeFileSync(index, raw);
    const corrupted = run(['--check']);
    assert.equal(corrupted.status, 1, corrupted.stdout + corrupted.stderr);
    assert((corrupted.stdout + corrupted.stderr).includes('与索引内容或字节数不一致'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
