const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const {
  buildWordTutorPrompt, buildPracticeTutorPrompt, buildGrammarTutorPrompt,
  vocabTutorHref, TUTOR_PROMPT_MAX_CHARS,
} = loadTs('src/lib/vocab/tutor-context.ts');

const sample = {
  word: 'abandon', translation: '放弃', phoneticUk: 'əˈbændən', phoneticUs: '', book: '高考高频核心词',
  grammar: 'abandon doing sth', senses: [{ pos: 'v.', zh: '放弃', exampleEn: 'Never abandon hope.', exampleZh: '永远不要放弃希望。' }],
};

function decodedHref(text) {
  return decodeURIComponent(vocabTutorHref(text).slice('/vocab/tutor?q='.length));
}

test('单词与作答上下文包含必要字段', () => {
  const word = buildWordTutorPrompt(sample);
  assert(word.includes('[上下文]') && word.includes('abandon doing sth'));
  const wrong = buildPracticeTutorPrompt(sample, 'en2zh', '坚持', 'wrong');
  assert(wrong.includes('我的作答：坚持') && wrong.includes('答错的原因'));
  assert(decodedHref(wrong).length <= TUTOR_PROMPT_MAX_CHARS);
});

test('全部词书词条提示词无undefined且URL长度受限', () => {
  const manifest = JSON.parse(fs.readFileSync('public/data/vocab/books.json', 'utf8'));
  let count = 0;
  for (const book of manifest.books) {
    for (const file of book.chunkFiles) {
      for (const raw of JSON.parse(fs.readFileSync('public/data/vocab/' + file, 'utf8')).words) {
        const text = buildWordTutorPrompt({ ...raw, book: book.name, grammar: raw.grammar || '', senses: raw.senses || [] });
        assert(!text.includes('undefined'), raw.word);
        assert(decodedHref(text).length <= TUTOR_PROMPT_MAX_CHARS);
        count++;
      }
    }
  }
  assert.equal(count, 3356);
});

test('全部36道语法题包含考点、正确答案和错误作答', () => {
  const items = JSON.parse(fs.readFileSync('data/vocab/grammar.gk.json', 'utf8')).items;
  assert.equal(items.length, 36);
  for (const item of items) {
    const chosen = item.options[(item.answerIndex + 1) % 4];
    const text = buildGrammarTutorPrompt(item, chosen, 'wrong');
    assert(text.includes(item.tags.join('、')));
    assert(text.includes(item.options[item.answerIndex]));
    assert(text.includes('我的作答：' + chosen));
    assert(!text.includes('undefined'));
  }
});
