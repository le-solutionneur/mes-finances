import { h } from './dom.js';
import { keypadPress } from '../logic/money.js';

// On-screen numeric keypad. With onSubmit, a tall « Valider » key sits in a fourth column,
// so the whole entry fits on a phone screen without scrolling.
// el.press(key) is exposed so a physical keyboard can drive it too.
export function createKeypad({ value = '', onChange, onSubmit, submitLabel = 'Valider' }) {
  let current = value;
  const press = (key) => {
    const next = keypadPress(current, key);
    if (next !== current) {
      current = next;
      onChange(current);
    }
  };
  const key = (k, cls) => h('button', {
    type: 'button', class: cls, 'aria-label': k === 'back' ? 'Effacer' : k, onClick: () => press(k),
  }, k === 'back' ? '⌫' : k);

  const el = onSubmit
    ? h('div', { class: 'keypad with-submit' },
      key('1'), key('2'), key('3'), key('back'),
      key('4'), key('5'), key('6'),
      h('button', { type: 'button', class: 'submit', onClick: () => onSubmit() }, submitLabel),
      key('7'), key('8'), key('9'),
      key('0', 'zero'), key('000'))
    : h('div', { class: 'keypad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'].map((k) => key(k)));
  el.press = press;
  return el;
}
