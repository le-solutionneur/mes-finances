import { test, assertEqual, assertTrue } from './runner.js';
import { h, clear } from '../app/js/ui/dom.js';

test('dom: h builds elements with classes, attributes, listeners and nested children', () => {
  let clicked = 0;
  const el = h('button', { class: 'btn primary', 'aria-label': 'Valider', onClick: () => clicked++ },
    'Valider', null, false, [' ', h('span', {}, '✓')]);
  assertEqual(el.className, 'btn primary');
  assertEqual(el.getAttribute('aria-label'), 'Valider');
  assertEqual(el.textContent, 'Valider ✓');
  el.click();
  assertEqual(clicked, 1);
});

test('dom: h sets dataset, style, boolean and value properties', () => {
  const input = h('input', { type: 'checkbox', checked: true, dataset: { id: 'x1' }, style: { color: 'red' } });
  assertTrue(input.checked);
  assertEqual(input.dataset.id, 'x1');
  assertEqual(input.style.color, 'red');
  const text = h('input', { value: '12' });
  assertEqual(text.value, '12');
  const off = h('button', { disabled: false });
  assertEqual(off.disabled, false);
});

test('dom: clear empties an element', () => {
  const ul = h('ul', {}, h('li', {}, 'a'), h('li', {}, 'b'));
  clear(ul);
  assertEqual(ul.childNodes.length, 0);
});
