import { test, assertEqual, assertDeepEqual, assertClose } from './runner.js';
import { fixtureCategories, expense } from './fixtures.js';
import { budgetFor, monthPace, budgetStatus, budgetAlerts } from '../app/js/logic/budgets.js';

const budgets = [
  { id: 'b1', categoryId: 'food', month: '2026-10', amount: 50000 },
  { id: 'b2', categoryId: 'food', month: '2026-12', amount: 60000 },
  { id: 'b3', categoryId: 'fuel', month: '2026-11', amount: 40000 },
];

const december = [
  expense('e1', 'food', 30000, '2026-12-02'),
  expense('e2', 'food', 18000, '2026-12-08'),
  expense('e3', 'fuel', 45000, '2026-12-05'),
  expense('e4', 'fees', 700, '2026-12-05'),
  expense('e5', 'food', 99999, '2026-11-30'),
  { id: 'i1', type: 'income', accountId: 'A', categoryId: 'salary', amount: 200000, date: '2026-12-01' },
];

test('budgets: budgetFor uses the latest budget effective on or before the month', () => {
  assertEqual(budgetFor(budgets, 'food', '2026-09'), 0);
  assertEqual(budgetFor(budgets, 'food', '2026-11'), 50000);
  assertEqual(budgetFor(budgets, 'food', '2026-12'), 60000);
  assertEqual(budgetFor(budgets, 'food', '2027-03'), 60000);
  assertEqual(budgetFor([...budgets, { id: 'b4', categoryId: 'food', month: '2027-01', amount: 0 }], 'food', '2027-02'), 0);
});

test('budgets: monthPace is the share of the month elapsed', () => {
  assertClose(monthPace('2026-12', '2026-12-15'), 15 / 31);
  assertEqual(monthPace('2026-11', '2026-12-15'), 1);
  assertEqual(monthPace('2027-01', '2026-12-15'), 0);
});

test('budgets: budgetStatus lists budgeted categories by usage', () => {
  const st = budgetStatus({ budgets, categories: fixtureCategories(), transactions: december, ym: '2026-12', today: '2026-12-15' });
  assertDeepEqual(st.map((s) => [s.categoryId, s.budget, s.spent, s.remaining, s.level]),
    [['fuel', 40000, 45000, -5000, 'over'], ['food', 60000, 48000, 12000, 'warn']]);
  assertClose(st[1].ratio, 0.8);
  assertClose(st[1].pace, 15 / 31);
});

test('budgets: level thresholds at 80 % and 100 %', () => {
  const run = (spent) => budgetStatus({
    budgets: [{ id: 'x', categoryId: 'food', month: '2026-12', amount: 60000 }],
    categories: fixtureCategories(),
    transactions: [expense('e', 'food', spent, '2026-12-01')],
    ym: '2026-12',
    today: '2026-12-15',
  })[0].level;
  assertEqual(run(47400), 'ok');
  assertEqual(run(48000), 'warn');
  assertEqual(run(60000), 'warn');
  assertEqual(run(60001), 'over');
});

test('budgets: archived categories are ignored and alerts keep warn/over only', () => {
  const categories = fixtureCategories().map((c) => (c.id === 'fuel' ? { ...c, archived: true } : c));
  const st = budgetStatus({ budgets, categories, transactions: december, ym: '2026-12', today: '2026-12-15' });
  assertDeepEqual(st.map((s) => s.categoryId), ['food']);
  const alerts = budgetAlerts({ budgets, categories: fixtureCategories(), transactions: december, ym: '2026-12', today: '2026-12-15' });
  assertEqual(alerts.length, 2);
  const calm = budgetAlerts({ budgets, categories: fixtureCategories(), transactions: [], ym: '2026-12', today: '2026-12-15' });
  assertEqual(calm.length, 0);
});
