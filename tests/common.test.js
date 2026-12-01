import { test, assertEqual, assertDeepEqual } from './runner.js';
import { optionsWithCurrent, guard } from '../app/js/ui/common.js';
import { withFrequencyDefaults } from '../app/js/ui/views/recurring.js';
import { createKeypad } from '../app/js/ui/keypad.js';

test('common: a select keeps a placeholder when its value is not offered', () => {
  const opts = [{ value: 'A', label: 'Espèces' }];
  assertDeepEqual(optionsWithCurrent(opts, 'A'), opts);
  assertDeepEqual(optionsWithCurrent(opts, 'C'), [{ value: '', label: 'Choisir…' }, ...opts]);
  assertDeepEqual(optionsWithCurrent(opts, ''), [{ value: '', label: 'Choisir…' }, ...opts]);
});

test('common: guard ignores calls while the previous one is running', async () => {
  let runs = 0;
  let release;
  const slow = guard(() => new Promise((resolve) => { runs++; release = resolve; }));
  const first = slow();
  slow();
  slow();
  assertEqual(runs, 1);
  release();
  await first;
  slow();
  assertEqual(runs, 2);
  release();
});

test('recurring: switching frequency fills the missing day, weekday and month', () => {
  assertDeepEqual(withFrequencyDefaults({ freq: 'weekly', day: 5 }, '2026-12-01'), { freq: 'weekly', day: 5, weekday: 2, month: 12 });
  assertDeepEqual(withFrequencyDefaults({ freq: 'yearly', weekday: 1 }, '2026-12-01'), { freq: 'yearly', day: 1, weekday: 1, month: 12 });
});

test('css: buttons do not trigger double-tap zoom', async () => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '../app/css/app.css';
  await new Promise((resolve, reject) => { link.onload = resolve; link.onerror = reject; document.head.appendChild(link); });
  const pad = createKeypad({ value: '', onChange: () => {} });
  document.body.appendChild(pad);
  try {
    assertEqual(getComputedStyle(pad.querySelector('button')).touchAction, 'manipulation');
  } finally {
    pad.remove();
    link.remove();
  }
});
