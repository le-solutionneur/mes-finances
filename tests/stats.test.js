import { test, assertEqual, assertDeepEqual } from './runner.js';
import { fixtureAccounts, fixtureCategories, fixtureTransactions, expense, byId } from './fixtures.js';
import {
  expenseByCategory, categoryAverage, monthlySeries, balanceSeries, topCategories, lastEntryDate, firstTrackedMonth,
} from '../app/js/logic/stats.js';

test('stats: expenses by category for a month, largest first', () => {
  const dec = [
    expense('a', 'fuel', 10000, '2026-12-03'),
    expense('b', 'food', 20000, '2026-12-01'),
    expense('c', 'food', 10000, '2026-12-04'),
    expense('d', 'food', 5000, '2026-11-30'),
    { id: 'e', type: 'transfer', accountId: 'A', toAccountId: 'B', amount: 9999, date: '2026-12-02' },
    { id: 'f', type: 'income', accountId: 'A', categoryId: 'salary', amount: 9999, date: '2026-12-02' },
  ];
  assertDeepEqual(expenseByCategory(dec, '2026-12'), [
    { categoryId: 'food', amount: 30000, share: 0.75 },
    { categoryId: 'fuel', amount: 10000, share: 0.25 },
  ]);
  assertDeepEqual(expenseByCategory([], '2026-12'), []);
});

test('stats: average of the previous months counts empty months as zero', () => {
  const hist = [expense('a', 'food', 30000, '2026-09-10'), expense('b', 'food', 60000, '2026-11-10'),
    expense('c', 'food', 1000000, '2026-12-01'), expense('d', 'food', 1000000, '2026-08-31')];
  assertEqual(categoryAverage(hist, 'food', '2026-12'), 30000);
  assertEqual(categoryAverage(hist, 'fuel', '2026-12'), 0);
});

test('stats: monthly series of income and expenses, oldest first', () => {
  assertDeepEqual(monthlySeries(fixtureTransactions(), '2026-12', 2),
    [{ ym: '2026-11', income: 100000, expense: 2500, net: 97500 }, { ym: '2026-12', income: 0, expense: 0, net: 0 }]);
  assertEqual(monthlySeries([], '2026-12').length, 12);
});

test('stats: balance series at each month end, capped at today', () => {
  assertDeepEqual(balanceSeries(fixtureAccounts(), fixtureTransactions(), '2026-12', '2026-12-01', 2),
    [{ ym: '2026-11', balance: 153500 }, { ym: '2026-12', balance: 155500 }]);
});

test('stats: top categories by recent use, ties broken by most recent', () => {
  const usage = [
    expense('a', 'fuel', 1, '2026-11-01'), expense('b', 'fuel', 1, '2026-11-02'), expense('c', 'fuel', 1, '2026-11-03'),
    expense('d', 'food', 1, '2026-11-20'), expense('e', 'food', 1, '2026-11-21'),
    expense('f', 'fees', 1, '2026-11-01'), expense('g', 'fees', 1, '2026-11-02'),
    expense('h', 'food', 1, '2026-08-01'), expense('i', 'food', 1, '2026-08-02'),
  ];
  const cats = byId(fixtureCategories());
  assertDeepEqual(topCategories(usage, 'expense', cats, '2026-12-01', 2), ['fuel', 'food']);
  assertDeepEqual(topCategories(usage, 'expense', cats, '2026-12-01'), ['fuel', 'food', 'fees']);
  assertDeepEqual(topCategories(usage, 'income', cats, '2026-12-01'), []);
  const archived = byId(fixtureCategories().map((c) => (c.id === 'fuel' ? { ...c, archived: true } : c)));
  assertDeepEqual(topCategories(usage, 'expense', archived, '2026-12-01', 2), ['food', 'fees']);
});

test('stats: firstTrackedMonth is the earliest account start or operation', () => {
  assertEqual(firstTrackedMonth(fixtureAccounts(), fixtureTransactions()), '2026-11');
  assertEqual(firstTrackedMonth(fixtureAccounts(), [expense('old', 'food', 1, '2026-08-31')]), '2026-08');
  assertEqual(firstTrackedMonth([], []), null);
});

test('stats: last entry date comes from creation time', () => {
  assertEqual(lastEntryDate([]), null);
  assertEqual(lastEntryDate([{ createdAt: '2026-11-03T10:00:00' }, { createdAt: '2026-11-28T09:00:00' }]), '2026-11-28');
});
