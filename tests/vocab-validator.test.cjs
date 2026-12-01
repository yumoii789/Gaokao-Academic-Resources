const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('镜像校验能发现同长度但不同内容的文件', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-validator-'));
  const source = path.join(temp, 'source');
  const mirror = path.join(temp, 'mirror');
  try {
    fs.cpSync('data/vocab', source, { recursive: true });
    fs.cpSync('data/vocab', mirror, { recursive: true });
    const run = () => spawnSync(process.execPath, ['scripts/vocab/validate-vocab.mjs', '--dir', source, '--mirror', mirror], {
      cwd: process.cwd(), encoding: 'utf8',
    });
    const clean = run();
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    const notice = path.join(mirror, 'NOTICE.md');
    const before = fs.readFileSync(notice);
    assert.equal(before[0], '#'.charCodeAt(0));
    before[0] = '!'.charCodeAt(0);
    fs.writeFileSync(notice, before);
    const corrupted = run();
    assert.equal(corrupted.status, 1, corrupted.stdout + corrupted.stderr);
    assert((corrupted.stdout + corrupted.stderr).includes('镜像内容不一致: NOTICE.md'));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
