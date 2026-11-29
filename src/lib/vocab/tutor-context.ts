import type { GrammarItem, LearnMode, VocabWord } from './types';

export const TUTOR_PROMPT_MAX_CHARS = 1800;

type TutorWord = Pick<VocabWord, 'word' | 'translation' | 'phoneticUk' | 'phoneticUs' | 'book' | 'senses' | 'grammar'>;

const MODE_LABELS: Record<LearnMode, string> = {
  en2zh: '英译中选择题',
  zh2en: '中译英选择题',
  spell: '拼写练习',
};

function prompt(lines: (string | null)[], request: string): string {
  return ['[上下文]', ...lines.filter((line): line is string => !!line), '[/上下文]', request].join('\n');
}

export function buildWordTutorPrompt(word: TutorWord): string {
  const phonetics = [word.phoneticUk && '英 /' + word.phoneticUk + '/', word.phoneticUs && '美 /' + word.phoneticUs + '/']
    .filter(Boolean)
    .join('；');
  const senses = word.senses.slice(0, 4).map((sense) => (sense.pos + ' ' + sense.zh).trim()).filter(Boolean).join('；');
  const example = word.senses.find((sense) => sense.exampleEn);
  return prompt([
    '单词：' + word.word,
    '词书：' + word.book,
    phonetics || null,
    '释义：' + (senses || word.translation || '源数据缺释义'),
    word.grammar ? '搭配/语法：' + word.grammar : null,
    example ? '例句：' + example.exampleEn + (example.exampleZh ? '（' + example.exampleZh + '）' : '') : null,
  ], '请讲解这个词的高考核心用法，并给一个适合考生的原创例句。');
}

export function buildPracticeTutorPrompt(
  word: TutorWord,
  mode: LearnMode,
  chosen: string | null,
  status?: 'correct' | 'wrong',
): string {
  const answer = mode === 'en2zh' ? word.translation : word.word;
  return prompt([
    '单词：' + word.word,
    '练习模式：' + MODE_LABELS[mode],
    '正确答案：' + (answer || '源数据缺释义'),
    chosen !== null ? '我的作答：' + chosen : null,
    status === 'wrong' ? '结果：答错' : status === 'correct' ? '结果：答对' : null,
  ], status === 'wrong'
    ? '请分析我答错的原因，用简短步骤讲解，并给一个易混点提醒。'
    : '请针对这道题补充核心用法和一个易混点提醒。');
}

export function buildGrammarTutorPrompt(
  item: GrammarItem,
  chosen: string | null,
  status?: 'correct' | 'wrong',
): string {
  const letters = ['A', 'B', 'C', 'D'];
  return prompt([
    '语法题：' + item.sentence,
    '考点：' + item.tags.join('、'),
    '选项：' + item.options.map((option, index) => letters[index] + '. ' + option).join('；'),
    '正确答案：' + letters[item.answerIndex] + '. ' + item.options[item.answerIndex],
    chosen !== null ? '我的作答：' + chosen : null,
    status === 'wrong' ? '结果：答错' : status === 'correct' ? '结果：答对' : null,
  ], status === 'wrong'
    ? '请分析我答错的原因，拆解句子结构并解释对应考点。'
    : '请拆解句子结构，补充对应考点的判断方法。');
}

export function vocabTutorHref(text: string): string {
  return '/vocab/tutor?q=' + encodeURIComponent(text.trim().slice(0, TUTOR_PROMPT_MAX_CHARS));
}
