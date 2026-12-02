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

test('设置与关闭按钮通过伪元素达到44px以上命中区', () => {
  const settings = fs.readFileSync('src/components/vocab/QuizSettings.tsx', 'utf8');
  const learn = fs.readFileSync('src/app/vocab/learn/page.tsx', 'utf8');
  const grammar = fs.readFileSync('src/app/vocab/grammar/page.tsx', 'utf8');
  const hub = fs.readFileSync('src/components/vocab/Hub.tsx', 'utf8');
  assert(settings.includes('before:-inset-1'));
  assert.equal(learn.split('before:-inset-1').length - 1, 2);
  assert(grammar.includes('before:-inset-1'));
  assert(hub.includes('before:-inset-y-[10px]'));
});

test('锁定背景后设置面板仍在视口内且自身可滚动', () => {
  const source = fs.readFileSync('src/components/vocab/QuizSettings.tsx', 'utf8');
  assert(source.includes('max-h-[calc(100vh-2rem)]'));
  assert(source.includes('supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]'));
  assert(source.includes('overflow-y-auto'));
  assert(source.includes('overscroll-contain'));
  assert(source.includes('restoreScroll();'));
});

test('默认键盘焦点环不覆盖组件自定义focus-visible样式', () => {
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert(css.includes(":focus-visible:not([class*='focus-visible:'])"));
  assert(css.includes('outline: 2px solid #4f46e5'));
  assert(css.includes('outline-offset: 3px'));
});

test('后台表单具有可访问名称与合适自动填充语义', () => {
  const source = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
  assert(source.includes('htmlFor="new-model"'));
  assert(source.includes('id="new-model"'));
  assert(source.includes('autoComplete="current-password"'));
  assert.equal(source.split('autoComplete="new-password"').length - 1, 2);
  assert(source.includes('autoComplete="off"'));
  assert(source.includes('type="url"'));
  assert(source.includes('inputMode="numeric"'));
});

test('全站提供跳转到主要内容的键盘链接', () => {
  const layout = fs.readFileSync('src/app/layout.tsx', 'utf8');
  assert(layout.includes('href="#main-content"'));
  assert(layout.includes('id="main-content"'));
  assert(layout.includes('tabIndex={-1}'));
  assert(layout.includes('sr-only focus:not-sr-only'));
  assert(layout.includes('跳转到主要内容'));
});

test('音标为屏幕阅读器提供英美发音语义', () => {
  const component = fs.readFileSync('src/components/vocab/PhoneticText.tsx', 'utf8');
  const dict = fs.readFileSync('src/app/vocab/dict/page.tsx', 'utf8');
  const learn = fs.readFileSync('src/app/vocab/learn/page.tsx', 'utf8');
  assert(component.includes('英式音标：') && component.includes('美式音标：'));
  assert(component.includes('sr-only') && component.includes('aria-hidden="true"'));
  assert(dict.includes('<PhoneticText kind="us"') && dict.includes('<PhoneticText kind="uk"'));
  assert(learn.includes('<PhoneticText kind="uk"') && learn.includes('<PhoneticText kind="us"'));
});

test('拼写与AI追问输入具有可访问名称', () => {
  const learn = fs.readFileSync('src/app/vocab/learn/page.tsx', 'utf8');
  const question = fs.readFileSync('src/components/ui/QuestionCard.tsx', 'utf8');
  assert(learn.includes("aria-label='输入英文拼写'"));
  assert(learn.includes("autoComplete='off'"));
  assert(learn.includes("autoCapitalize='none'"));
  assert(learn.includes('spellCheck={false}'));
  assert(question.includes("aria-label='继续追问本题'"));
});

test('翻译原文与结果均具有正确语言属性', () => {
  const source = fs.readFileSync('src/app/vocab/translate/page.tsx', 'utf8');
  assert(source.includes('id="translate-source"'));
  assert(source.includes("lang={dir === 'en2zh' ? 'en' : 'zh-CN'}"));
  assert(source.includes("lang={dir === 'en2zh' ? 'zh-CN' : 'en'}"));
});

test('PDF镜像失败后显示明确状态并可直接重试', () => {
  const source = fs.readFileSync('src/components/ui/QuestionBrowser.tsx', 'utf8');
  assert(source.includes('probeAttempt'));
  assert(source.includes('[candidates, onResolved, probeAttempt]'));
  assert(source.includes("role='status'"));
  assert(source.includes('重新探测镜像'));
  assert(source.includes("probeState === 'failed'"));
  assert(source.includes('min-h-[44px]'));
});

test('AI追问在输入法组合期间不会误发送', () => {
  const source = fs.readFileSync('src/components/ui/QuestionCard.tsx', 'utf8');
  assert(source.includes("event.key === 'Enter' && !event.nativeEvent.isComposing"));
  assert(source.includes('event.preventDefault();'));
});

test('词典结果数量变化会礼貌播报且不打断阅读', () => {
  const source = fs.readFileSync('src/app/vocab/dict/page.tsx', 'utf8');
  assert(source.includes('aria-live="polite"'));
  assert(source.includes('aria-atomic="true"'));
});

test('AI与后台错误使用alert，保存成功使用status', () => {
  const question = fs.readFileSync('src/components/ui/QuestionCard.tsx', 'utf8');
  const admin = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
  assert(question.includes('role="alert"'));
  assert.equal(admin.split('role="alert"').length - 1, 2);
  assert(admin.includes('role="status"'));
});

test('全站搜题加载、错误和结果数量具有状态语义', () => {
  const source = fs.readFileSync('src/components/ui/QuestionBrowser.tsx', 'utf8');
  assert(source.includes("role='status'"));
  assert(source.includes("role='alert'"));
  assert(source.includes("aria-live={view === 'search' ? 'polite' : undefined}"));
  assert(source.includes("aria-atomic={view === 'search' ? true : undefined}"));
});

test('后台模型删除按钮提供模型名与扩大命中区', () => {
  const source = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
  assert(source.includes("aria-label={'删除模型 ' + model}"));
  assert(source.includes('before:-inset-y-2'));
});

test('后台模型选择使用带标题的原生单选组', () => {
  const source = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
  assert(source.includes('<fieldset'));
  assert(source.includes('<legend className="sr-only">选择默认模型</legend>'));
  assert(source.includes('name="selected-model"'));
  assert(source.includes('</fieldset>'));
});

test('闪卡支持方向键与首末跳转且避开输入控件', () => {
  const source = fs.readFileSync('src/components/vocab/Flashcards.tsx', 'utf8');
  assert(source.includes("event.key === 'ArrowRight'"));
  assert(source.includes("event.key === 'ArrowLeft'"));
  assert(source.includes("event.key === 'Home'"));
  assert(source.includes("event.key === 'End'"));
  assert(source.includes("target.tagName === 'INPUT'"));
  assert(source.includes("target.tagName === 'TEXTAREA'"));
  assert(source.includes("target.tagName === 'SELECT'"));
  assert(source.includes('target.isContentEditable'));
});

test('闪卡快捷键在导航区可被发现', () => {
  const source = fs.readFileSync('src/components/vocab/Flashcards.tsx', 'utf8');
  assert(source.includes('←/→ 切换 · Home/End 首末词 · Enter/Space 翻卡'));
});

test('闪卡位置变化具有完整可访问播报', () => {
  const source = fs.readFileSync('src/components/vocab/Flashcards.tsx', 'utf8');
  assert(source.includes("aria-live='polite'"));
  assert(source.includes("aria-atomic='true'"));
  assert(source.includes("aria-label={'第 ' + (safeIndex + 1) + ' 词，共 ' + filtered.length + ' 词'}"));
});

test('闪卡快捷键提示通过aria-describedby关联卡片', () => {
  const source = fs.readFileSync('src/components/vocab/Flashcards.tsx', 'utf8');
  assert(source.includes("aria-describedby='flashcard-keyboard-hint'"));
  assert(source.includes("id='flashcard-keyboard-hint'"));
});

test('搜题支持离线缓存提示与在线重试', () => {
  const source = fs.readFileSync('src/components/ui/QuestionBrowser.tsx', 'utf8');
  assert(source.includes('readCachedSearchIndex'));
  assert(source.includes('离线缓存'));
  assert(source.includes('重试在线索引'));
});

test('语法题库复用词库JSON缓存', () => {
  const source = fs.readFileSync('src/lib/vocab/grammar.ts', 'utf8');
  assert(source.includes("import { fetchVocabJson } from './json-cache'"));
  assert(source.includes('fetchVocabJson<{ items?: unknown }>(GRAMMAR_DATA_URL)'));
  assert(!source.includes('await fetch(GRAMMAR_DATA_URL)'));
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
