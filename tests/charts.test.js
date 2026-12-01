import { test, assertEqual, assertTrue } from './runner.js';
import { hBars, groupedBars, lineChart } from '../app/js/ui/charts.js';
import { compactAmount } from '../app/js/logic/money.js';

test('charts: compact axis amounts', () => {
  assertEqual(compactAmount(0), '0');
  assertEqual(compactAmount(950), '950');
  assertEqual(compactAmount(450000), '450 k');
  assertEqual(compactAmount(1250000), '1,3 M');
  assertEqual(compactAmount(-20000), '-20 k');
});

test('charts: grouped bars draw one mark per value, scaled to the max', () => {
  const chart = groupedBars([{ label: 'nov.', a: 100000, b: 2500 }, { label: 'déc.', a: 0, b: 0 }], { aLabel: 'Entrées', bLabel: 'Dépenses' });
  assertEqual(chart.querySelectorAll('[data-value]').length, 4);
  const big = chart.querySelector('[data-value="100000"]');
  const small = chart.querySelector('[data-value="2500"]');
  assertTrue(Number(big.dataset.h) > Number(small.dataset.h));
  assertEqual(Number(chart.querySelector('[data-value="0"]').dataset.h), 0);
  assertTrue(chart.textContent.includes('Entrées') && chart.textContent.includes('Dépenses'));
});

test('charts: grouped bars show the values of a tapped month', () => {
  const chart = groupedBars([{ label: 'nov.', a: 100000, b: 2500, title: 'novembre 2026' }], { aLabel: 'Entrées', bLabel: 'Dépenses' });
  chart.querySelector('[data-index="0"]').dispatchEvent(new Event('click', { bubbles: true }));
  assertTrue(chart.querySelector('.caption').textContent.includes('100 000'));
  assertTrue(chart.querySelector('.caption').textContent.includes('novembre 2026'));
});

test('charts: line chart has a point per value and handles negatives', () => {
  const chart = lineChart([{ label: 'nov.', value: -5000 }, { label: 'déc.', value: 155500 }]);
  assertEqual(chart.querySelectorAll('circle[data-value]').length, 2);
  assertTrue(chart.textContent.includes('Voir les valeurs'));
});

test('charts: horizontal bars carry their values as text', () => {
  const bars = hBars([{ label: 'Alimentation', value: 30000, share: 0.75 }, { label: 'Transport', value: 10000, share: 0.25 }]);
  assertTrue(bars.textContent.includes('30 000'));
  assertTrue(bars.textContent.includes('75 %'));
  const widths = [...bars.querySelectorAll('.bar')].map((b) => b.style.width);
  assertEqual(widths[0], '100%');
  assertEqual(widths[1], '33%');
});
