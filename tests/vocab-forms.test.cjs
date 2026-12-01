const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const words = JSON.parse(fs.readFileSync('public/data/vocab/words.gk-core-140.001.json', 'utf8')).words;
const byWord = new Map(words.map((word) => [word.word.toLowerCase(), word]));

test('现在分词与过去式使用正确字段且无双写错误', () => {
  const expected = {
    abandon: 'abandoning', admit: 'admitting', commit: 'committing',
    consider: 'considering', deliver: 'delivering', discover: 'discovering',
    embarrass: 'embarrassing', encounter: 'encountering',
  };
  for (const [name, value] of Object.entries(expected)) {
    const word = byWord.get(name);
    assert(word, name + ' 应存在于种子词库');
    assert.equal(word.forms.presentParticiple, value, name + ' 现在分词');
    assert(!('ing' in word.forms), name + ' 不应再使用 ing 字段');
  }
  assert.equal(byWord.get('abandon').forms.past, 'abandoned');
  assert.equal(byWord.get('embarrass').forms.past, 'embarrassed');
});

test('双音节及以上形容词使用more与most而非机械加er', () => {
  const expected = {
    absent: 'more absent', anxious: 'more anxious', brilliant: 'more brilliant',
    cautious: 'more cautious', constant: 'more constant', content: 'more content',
    curious: 'more curious', current: 'more current',
  };
  for (const [name, comparative] of Object.entries(expected)) {
    const word = byWord.get(name);
    assert(word, name + ' 应存在于种子词库');
    assert.equal(word.forms.comparative, comparative, name + ' 比较级');
    assert.equal(word.forms.superlative, comparative.replace(/^more /, 'most '), name + ' 最高级');
  }
});

test('不规则动词bid的三个词形均完整', () => {
  const bid = byWord.get('bid');
  assert(bid, 'bid 应存在于种子词库');
  assert.equal(bid.forms.past, 'bid');
  assert.equal(bid.forms.pastParticiple, 'bid');
  assert.equal(bid.forms.presentParticiple, 'bidding');
});

test('全部种子词形字段符合公开schema', () => {
  const allowed = new Set(['plural', 'past', 'pastParticiple', 'presentParticiple', 'thirdPerson', 'comparative', 'superlative']);
  for (const word of words) {
    for (const key of Object.keys(word.forms ?? {})) {
      assert(allowed.has(key), word.word + ' 含非法字段 ' + key);
    }
  }
});
