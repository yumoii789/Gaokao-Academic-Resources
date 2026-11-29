import fs from 'node:fs';

const files = ['data/vocab/grammar.gk.json', 'public/data/vocab/grammar.gk.json'];
const errors = [];
const docs = files.map((file) => {
  if (!fs.existsSync(file)) {
    errors.push('缺少 ' + file);
    return null;
  }
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { errors.push(file + ' 解析失败: ' + error.message); return null; }
});
if (docs.every(Boolean) && !fs.readFileSync(files[0]).equals(fs.readFileSync(files[1]))) errors.push('语法题库镜像内容不一致');
const ids = new Set();
for (const item of docs[0]?.items ?? []) {
  if (!/^gram-gk-\d{4}$/.test(item.id ?? '')) errors.push('非法 id: ' + item.id);
  if (ids.has(item.id)) errors.push('重复 id: ' + item.id);
  ids.add(item.id);
  if ((item.sentence?.match(/____/g) ?? []).length !== 1) errors.push(item.id + ' 必须且只能有一个 ____ 空格');
  if (!Array.isArray(item.options) || item.options.length !== 4 || item.options.some((option) => typeof option !== 'string' || !option.trim())) errors.push(item.id + ' options 必须为 4 个非空字符串');
  if (new Set(item.options ?? []).size !== 4) errors.push(item.id + ' options 不得重复');
  if (!Number.isInteger(item.answerIndex) || item.answerIndex < 0 || item.answerIndex > 3) errors.push(item.id + ' answerIndex 非法');
  if (![1, 2, 3].includes(item.difficulty)) errors.push(item.id + ' difficulty 非法');
  if (!Array.isArray(item.tags) || item.tags.length === 0 || item.tags.some((tag) => typeof tag !== 'string' || !tag.trim())) errors.push(item.id + ' tags 非法');
  if (!item.analysis?.grammar?.trim() || !item.analysis?.sentenceZh?.trim()) errors.push(item.id + ' 缺语法或整句解析');
  if (!Array.isArray(item.analysis?.wordGloss) || item.analysis.wordGloss.length === 0) errors.push(item.id + ' wordGloss 不能为空');
  for (const gloss of item.analysis?.wordGloss ?? []) if (!gloss.en?.trim() || !gloss.zh?.trim()) errors.push(item.id + ' wordGloss 字段不全');
}
for (let i = 1; i <= 12; i++) {
  const id = 'gram-gk-' + String(i).padStart(4, '0');
  if (!ids.has(id)) errors.push('原种子题缺失: ' + id);
}
const answerCounts = [0, 0, 0, 0];
for (const item of docs[0]?.items ?? []) if (Number.isInteger(item.answerIndex)) answerCounts[item.answerIndex]++;
if (Math.max(...answerCounts) - Math.min(...answerCounts) > 1) errors.push('正确答案 A/B/C/D 位置分布不均衡: ' + answerCounts.join('/'));
if (docs[0]?.schemaVersion !== 1) errors.push('schemaVersion 必须为 1');
if (!Array.isArray(docs[0]?.items) || docs[0].items.length < 12) errors.push('题库至少保留原 12 题');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('PASS: 语法题库校验通过 (' + docs[0].items.length + ' 题，原 12 题 ID 齐全，镜像一致)');
