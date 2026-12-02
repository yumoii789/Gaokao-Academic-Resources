import fs from 'node:fs';
import crypto from 'node:crypto';

const indexPath = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'public/data/search-index.json';
const versionPath = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'public/data/search-index-version.json';
const check = process.argv.includes('--check');
const bytes = fs.readFileSync(indexPath);
const expected = {
  schemaVersion: 1,
  sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  bytes: bytes.length,
};

if (check) {
  const actual = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  if (actual.schemaVersion !== expected.schemaVersion || actual.sha256 !== expected.sha256 || actual.bytes !== expected.bytes) {
    console.error('FAIL: search-index-version.json 与索引内容或字节数不一致，请运行 node scripts/search/write-search-version.mjs');
    process.exit(1);
  }
  console.log('PASS: 搜题索引版本一致 (' + expected.sha256.slice(0, 12) + ', ' + expected.bytes + ' bytes)');
} else {
  fs.writeFileSync(versionPath, JSON.stringify(expected, null, 2) + '\n');
  console.log('WROTE ' + versionPath + ' (' + expected.sha256 + ')');
}
