import { test, assertDeepEqual } from './runner.js';
import { fixtureTransactions, expense } from './fixtures.js';
import { filterTransactions, groupByDay } from '../app/js/ui/views/operations.js';

test('operations: filter by month and account, newest first', () => {
  assertDeepEqual(filterTransactions(fixtureTransactions(), { ym: '2026-11', accountId: 'A' }).map((t) => t.id), ['t6', 't5', 't3', 't1']);
});

test('operations: filter by category and type', () => {
  assertDeepEqual(filterTransactions(fixtureTransactions(), { ym: '2026-11', categoryId: 'fees' }).map((t) => t.id), ['t4']);
  assertDeepEqual(filterTransactions(fixtureTransactions(), { ym: '2026-11', type: 'income' }).map((t) => t.id), ['t2']);
});

test('operations: search in notes ignores case and accents', () => {
  const withNotes = [
    expense('a', 'food', 1, '2026-12-02', { note: 'Facture électricité' }),
    expense('b', 'food', 1, '2026-12-03', { note: 'Marché' }),
    expense('c', 'food', 1, '2026-11-03', { note: 'électricité novembre' }),
  ];
  assertDeepEqual(filterTransactions(withNotes, { ym: '2026-12', query: 'ELEC' }).map((t) => t.note), ['Facture électricité']);
  assertDeepEqual(filterTransactions(withNotes, { ym: '2026-12', query: 'marche' }).map((t) => t.id), ['b']);
});

test('operations: same-day operations are ordered by creation time', () => {
  const a = { ...expense('a', 'food', 1, '2026-12-02'), createdAt: '2026-12-02T08:00:00Z' };
  const b = { ...expense('b', 'food', 1, '2026-12-02'), createdAt: '2026-12-02T09:00:00Z' };
  assertDeepEqual(filterTransactions([a, b], { ym: '2026-12' }).map((t) => t.id), ['b', 'a']);
});

test('operations: days are grouped with their net total', () => {
  assertDeepEqual(groupByDay(fixtureTransactions().filter((t) => t.date === '2026-11-10')).map((g) => [g.date, g.total]), [['2026-11-10', -500]]);
  const groups = groupByDay(filterTransactions(fixtureTransactions(), { ym: '2026-11' }));
  assertDeepEqual(groups.map((g) => [g.date, g.total, g.items.length]),
    [['2026-11-20', 0, 1], ['2026-11-15', 0, 1], ['2026-11-10', -500, 2], ['2026-11-05', 100000, 1], ['2026-11-02', -2000, 1]]);
});
