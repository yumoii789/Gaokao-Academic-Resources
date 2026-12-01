const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../scripts/test/load-ts.cjs');
const { keepFocusInside } = loadTs('src/lib/focus.ts');

function fixture() {
  const elements = ['close', 'select', 'reset'].map((name) => ({
    name,
    focused: false,
    focus() { this.focused = true; },
    getAttribute() { return null; },
  }));
  const container = {
    querySelectorAll: () => elements,
    contains: (element) => elements.includes(element),
  };
  const event = (key = 'Tab', shiftKey = false) => ({
    key, shiftKey, prevented: false,
    preventDefault() { this.prevented = true; },
  });
  return { elements, container, event };
}

test('Tab在最后一个控件循环到第一个，Shift+Tab反向循环', () => {
  const { elements, container, event } = fixture();
  global.document = { activeElement: elements[2] };
  const forward = event();
  keepFocusInside(forward, container);
  assert(forward.prevented && elements[0].focused);
  global.document = { activeElement: elements[0] };
  const backward = event('Tab', true);
  keepFocusInside(backward, container);
  assert(backward.prevented && elements[2].focused);
});

test('中间控件不拦截Tab，焦点在外部时拉回抽屉', () => {
  const { elements, container, event } = fixture();
  global.document = { activeElement: elements[1] };
  const middle = event();
  keepFocusInside(middle, container);
  assert(!middle.prevented && !elements[0].focused && !elements[2].focused);
  global.document = { activeElement: null };
  const outside = event('Tab', true);
  keepFocusInside(outside, container);
  assert(outside.prevented && elements[2].focused);
  const other = event('Escape');
  keepFocusInside(other, container);
  assert(!other.prevented);
});
