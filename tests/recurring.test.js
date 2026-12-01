import { test, assertEqual, assertDeepEqual } from './runner.js';
import { occurrencesBetween, dueOccurrences, pendingList, describeRule, nextOccurrence } from '../app/js/logic/recurring.js';

test('recurring: monthly day 31 is clamped to short months', () => {
  const m31 = { freq: 'monthly', day: 31, startDate: '2026-01-15', active: true };
  assertDeepEqual(occurrencesBetween(m31, '2026-01-31', '2026-04-30'), ['2026-02-28', '2026-03-31', '2026-04-30']);
});

test('recurring: weekly on a given weekday', () => {
  const mon = { freq: 'weekly', weekday: 1, startDate: '2026-11-01', active: true };
  assertDeepEqual(occurrencesBetween(mon, '2026-11-30', '2026-12-14'), ['2026-12-07', '2026-12-14']);
});

test('recurring: yearly on 29 February falls back to 28 in normal years', () => {
  const feb29 = { freq: 'yearly', month: 2, day: 29, startDate: '2024-01-01', active: true };
  assertDeepEqual(occurrencesBetween(feb29, '2024-12-31', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
});

const rent = { id: 'r1', freq: 'monthly', day: 5, startDate: '2026-09-01', endDate: '2026-11-30', active: true };

test('recurring: dueOccurrences respects start and end dates', () => {
  assertDeepEqual(dueOccurrences(rent, '2026-12-10'), ['2026-09-05', '2026-10-05', '2026-11-05']);
  assertDeepEqual(dueOccurrences({ ...rent, endDate: undefined, startDate: '2026-11-10' }, '2026-12-10'), ['2026-12-05']);
});

test('recurring: dueOccurrences starts after the last handled date', () => {
  assertDeepEqual(dueOccurrences({ ...rent, endDate: undefined, lastHandledDate: '2026-10-05' }, '2026-12-10'),
    ['2026-11-05', '2026-12-05']);
  assertDeepEqual(dueOccurrences({ ...rent, endDate: undefined, lastHandledDate: '2026-12-05' }, '2026-12-10'), []);
});

test('recurring: paused rules have nothing due', () => {
  assertDeepEqual(dueOccurrences({ ...rent, active: false }, '2026-12-10'), []);
});

test('recurring: pendingList gives the oldest due date per rule', () => {
  const mon = { id: 'r2', freq: 'weekly', weekday: 1, startDate: '2026-11-01', active: true };
  assertDeepEqual(pendingList([mon, rent, { ...rent, id: 'r3', active: false }], '2026-12-10'), [
    { ruleId: 'r1', date: '2026-09-05', count: 3 },
    { ruleId: 'r2', date: '2026-11-02', count: 6 },
  ]);
});

test('recurring: nextOccurrence is the oldest due date, else the next one to come', () => {
  assertEqual(nextOccurrence(rent, '2026-12-10'), '2026-09-05');
  const open = { ...rent, endDate: undefined, lastHandledDate: '2026-12-05' };
  assertEqual(nextOccurrence(open, '2026-12-10'), '2027-01-05');
  assertEqual(nextOccurrence({ ...rent, lastHandledDate: '2026-11-05' }, '2026-12-10'), null);
  assertEqual(nextOccurrence({ ...open, startDate: '2027-03-01', lastHandledDate: undefined }, '2026-12-10'), '2027-03-05');
});

test('recurring: describeRule in French', () => {
  assertEqual(describeRule({ freq: 'monthly', day: 5 }), 'Tous les mois, le 5');
  assertEqual(describeRule({ freq: 'monthly', day: 1 }), 'Tous les mois, le 1er');
  assertEqual(describeRule({ freq: 'weekly', weekday: 1 }), 'Toutes les semaines, le lundi');
  assertEqual(describeRule({ freq: 'yearly', month: 3, day: 15 }), 'Tous les ans, le 15 mars');
});
