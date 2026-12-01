const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('答题选项具有fieldset与legend语义', () => {
  const source = fs.readFileSync('src/components/vocab/QuizCard.tsx', 'utf8');
  assert(source.includes('<fieldset className="space-y-3 mb-4">'));
  assert(source.includes('<legend className="sr-only">选项</legend>'));
  assert(source.includes('</fieldset>'));
  assert(!source.includes('role="group" aria-label="选项"'));
});

test('减少动态偏好保留状态但取消动画与延迟', () => {
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert(css.includes('animation-duration: 0.01ms !important'));
  assert(css.includes('transition-duration: 0.01ms !important'));
  assert(css.includes('animation-delay: 0ms !important'));
  assert(css.includes('transition-delay: 0ms !important'));
  assert(!css.includes('transform-style: flat'));
});

test('进度条保持8px视觉高度但具有48px触摸命中区', () => {
  const source = fs.readFileSync('src/components/vocab/QuizCard.tsx', 'utf8');
  assert(source.includes('h-2 flex-1'));
  assert(source.includes('before:-inset-y-5'));
  assert(source.includes('before:absolute'));
});

test('移动端能力查询与键盘视口契约保持有效', () => {
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  const layout = fs.readFileSync('src/app/layout.tsx', 'utf8');
  assert(css.includes('@media (hover: hover) and (pointer: fine)'));
  assert(css.includes('@media (pointer: coarse)'));
  assert(layout.includes("interactiveWidget: 'resizes-content'"));
  assert(!layout.includes('user-scalable=no'));
  assert(!layout.includes('maximum-scale=1'));
});
