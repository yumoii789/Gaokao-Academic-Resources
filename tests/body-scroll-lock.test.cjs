const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { lockBodyScroll } = loadTs('src/lib/body-scroll-lock.ts');

function mockPage({ width, overflow, inlinePadding, computedPadding, overscroll }) {
  const body = { style: { overflow, paddingRight: inlinePadding } };
  const documentElement = { clientWidth: 1000 - width, style: { overscrollBehavior: overscroll } };
  global.document = { body, documentElement };
  global.window = {
    innerWidth: 1000,
    getComputedStyle: () => ({ paddingRight: computedPadding }),
  };
  return { body, documentElement };
}

test('锁定背景并补偿桌面滚动条，恢复时还原内联样式', () => {
  const { body, documentElement } = mockPage({ width: 15, overflow: 'auto', inlinePadding: '4px', computedPadding: '6px', overscroll: 'auto' });
  const restore = lockBodyScroll();
  assert.equal(body.style.overflow, 'hidden');
  assert.equal(body.style.paddingRight, '21px');
  assert.equal(documentElement.style.overscrollBehavior, 'none');
  restore();
  assert.equal(body.style.overflow, 'auto');
  assert.equal(body.style.paddingRight, '4px');
  assert.equal(documentElement.style.overscrollBehavior, 'auto');
});

test('无滚动条时不增加padding，但恢复原有overscroll', () => {
  const { body, documentElement } = mockPage({ width: 0, overflow: '', inlinePadding: '2px', computedPadding: '2px', overscroll: 'contain' });
  const restore = lockBodyScroll();
  assert.equal(body.style.overflow, 'hidden');
  assert.equal(body.style.paddingRight, '2px');
  assert.equal(documentElement.style.overscrollBehavior, 'none');
  restore();
  assert.equal(body.style.overflow, '');
  assert.equal(body.style.paddingRight, '2px');
  assert.equal(documentElement.style.overscrollBehavior, 'contain');
});
