import { test, assertEqual, assertDeepEqual } from './runner.js';
import { pick } from './fixtures.js';
import { goalSaved, goalProgress, reservedTotal } from '../app/js/logic/goals.js';

const g1 = { id: 'g1', name: 'Fête', target: 300000, deadline: '2027-05-31', archived: false };
const moves = [
  { id: 'm1', goalId: 'g1', amount: 100000, direction: 'in', date: '2026-10-01' },
  { id: 'm2', goalId: 'g1', amount: 80000, direction: 'in', date: '2026-11-01' },
  { id: 'm3', goalId: 'g1', amount: 30000, direction: 'out', date: '2026-11-15' },
  { id: 'm4', goalId: 'g2', amount: 9000, direction: 'in', date: '2026-11-15' },
];

test('goals: saved amount is money in minus money out', () => {
  assertEqual(goalSaved('g1', moves), 150000);
  assertEqual(goalSaved('none', moves), 0);
});

test('goals: progress with a deadline gives the monthly amount needed', () => {
  assertDeepEqual(goalProgress(g1, moves, '2026-12-01'),
    { saved: 150000, remaining: 150000, ratio: 0.5, achieved: false, monthsLeft: 6, monthlyNeeded: 25000, overdue: false });
});

test('goals: no deadline means no monthly amount', () => {
  const p = goalProgress({ ...g1, deadline: undefined }, moves, '2026-12-01');
  assertEqual(p.monthsLeft, null);
  assertEqual(p.monthlyNeeded, null);
  assertEqual(p.overdue, false);
});

test('goals: a passed deadline asks for the whole remainder', () => {
  assertDeepEqual(pick(goalProgress({ ...g1, deadline: '2026-11-30' }, moves, '2026-12-01'), ['monthsLeft', 'monthlyNeeded', 'overdue']),
    { monthsLeft: 0, monthlyNeeded: 150000, overdue: true });
});

test('goals: monthly amount is rounded up', () => {
  assertEqual(goalProgress({ ...g1, target: 250000, deadline: '2027-02-28' }, moves, '2026-12-01').monthlyNeeded, 33334);
});

test('goals: an achieved goal needs nothing more', () => {
  assertDeepEqual(pick(goalProgress({ ...g1, target: 100000 }, moves, '2026-12-01'), ['remaining', 'ratio', 'achieved', 'monthlyNeeded', 'overdue']),
    { remaining: 0, ratio: 1, achieved: true, monthlyNeeded: 0, overdue: false });
});

test('goals: reserved total ignores archived goals', () => {
  assertEqual(reservedTotal([g1, { id: 'g2', archived: true }], moves), 150000);
  assertEqual(reservedTotal([g1, { id: 'g2', archived: false }], moves), 159000);
});
