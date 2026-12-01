const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { wordQids, mergeVocabWord, filterWordsByBook, vocabBookOptions, vocabSearchRank, fulfilledValues } = loadTs('src/lib/vocab/engine.ts');

function word(overrides) {
  return {
    id: 'mock-agriculture', word: 'agriculture', translation: '农业', phoneticUk: '', phoneticUs: '',
    difficulty: 1, book: '高考高频核心词', senses: [], grammar: '', forms: {}, ...overrides,
  };
}

test('互译排除空释义词，拼写保留全部词', () => {
  const words = [word({}), word({ id: 'empty', word: 'empty', translation: '  ' })];
  assert.deepEqual(wordQids('en2zh', words), ['en2zh:mock-agriculture']);
  assert.deepEqual(wordQids('zh2en', words), ['zh2en:mock-agriculture']);
  assert.deepEqual(wordQids('spell', words), ['spell:mock-agriculture', 'spell:empty']);
});

test('跨书合并保留完整归属与大小写历史身份', () => {
  const original = word({});
  const seed = word({ id: 'seed-Agriculture', word: 'Agriculture', sourceBooks: ['高考高频核心词'] });
  const outline = word({ id: 'outline-agriculture', sourceBooks: ['突破高考大纲词汇'] });
  const merged = mergeVocabWord(mergeVocabWord(original, seed, true), outline, false);
  assert.equal(merged.id, original.id);
  assert.equal(merged.word, original.word);
  assert.deepEqual(merged.legacyIds, [seed.id]);
  assert.deepEqual(merged.legacyWords, [seed.word]);
  assert.deepEqual(merged.sourceBooks, ['高考高频核心词', '突破高考大纲词汇']);
  assert.deepEqual(filterWordsByBook([merged], '突破高考大纲词汇'), [merged]);
  assert.deepEqual(Object.fromEntries(vocabBookOptions([merged]).map((option) => [option.name, option.count])), {
    '突破高考大纲词汇': 1,
    '高考高频核心词': 1,
  });
});

test('词典搜索按精确、前缀和释义相关度稳定排序', () => {
  const pool = [
    word({ id: 'contains', word: 'preabandon', translation: '前缀包含' }),
    word({ id: 'exact', word: 'abandon', translation: '放弃' }),
    word({ id: 'prefix', word: 'abandonment', translation: '遗弃' }),
    word({ id: 'translation', word: 'quit', translation: '放弃' }),
  ];
  const englishMatches = pool.filter((item) => item.id !== 'translation');
  const sorted = englishMatches.slice().sort((a, b) => vocabSearchRank(a, 'abandon') - vocabSearchRank(b, 'abandon'));
  assert.deepEqual(sorted.map((item) => item.id), ['exact', 'prefix', 'contains']);
  const chinese = [
    word({ id: 'containsZh', word: 'hope', translation: '永不放弃' }),
    word({ id: 'exactZh', word: 'quit', translation: '放弃' }),
    word({ id: 'prefixZh', word: 'abstain', translation: '放弃希望' }),
  ];
  const sortedChinese = chinese.slice().sort((a, b) => vocabSearchRank(a, '放弃') - vocabSearchRank(b, '放弃'));
  assert.deepEqual(sortedChinese.map((item) => item.id), ['exactZh', 'prefixZh', 'containsZh']);
  assert.equal(vocabSearchRank(pool[0], ''), 0);
});

test('部分词书加载失败时仍保留成功结果且维持顺序', async () => {
  const values = await fulfilledValues([
    Promise.resolve('seed'),
    Promise.reject(new Error('one book failed')),
    Promise.resolve('core'),
  ]);
  assert.deepEqual(values, ['seed', 'core']);
  assert.deepEqual(await fulfilledValues([Promise.reject(new Error('offline'))]), []);
});
