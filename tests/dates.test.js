import { test, assertEqual, assertDeepEqual } from './runner.js';
import {
  toISODate, parseISODate, isValidISODate, addDays, daysBetween, monthOf, daysInMonth, addMonths,
  monthDiff, monthRange, weekdayOf, formatDateFr, formatDateShort, formatMonthFr, dateOfIso, today,
} from '../app/js/logic/dates.js';

test('dates: toISODate uses the local calendar date', () => {
  assertEqual(toISODate(new Date(2026, 11, 1)), '2026-12-01');
  assertEqual(toISODate(parseISODate('2026-03-09')), '2026-03-09');
  assertEqual(today(), toISODate(new Date()));
});

test('dates: addDays crosses months, years and leap days', () => {
  assertEqual(addDays('2026-12-31', 1), '2027-01-01');
  assertEqual(addDays('2024-03-01', -1), '2024-02-29');
  assertEqual(daysBetween('2026-12-01', '2026-12-04'), 3);
  assertEqual(daysBetween('2026-03-28', '2026-03-30'), 2);
});

test('dates: month helpers', () => {
  assertEqual(monthOf('2026-12-01'), '2026-12');
  assertEqual(daysInMonth('2026-02'), 28);
  assertEqual(daysInMonth('2024-02'), 29);
  assertEqual(addMonths('2026-12', 1), '2027-01');
  assertEqual(addMonths('2026-01', -1), '2025-12');
  assertEqual(monthDiff('2026-12', '2027-03'), 3);
  assertDeepEqual(monthRange('2026-02'), { start: '2026-02-01', end: '2026-02-28' });
});

test('dates: weekdayOf starts the week on Monday', () => {
  assertEqual(weekdayOf('2026-12-01'), 2);
  assertEqual(weekdayOf('2026-11-30'), 1);
  assertEqual(weekdayOf('2026-12-06'), 7);
});

test('dates: isValidISODate rejects impossible dates', () => {
  assertEqual(isValidISODate('2026-02-30'), false);
  assertEqual(isValidISODate('2026-02-28'), true);
  assertEqual(isValidISODate('abc'), false);
  assertEqual(isValidISODate(undefined), false);
});

test('dates: French formatting', () => {
  assertEqual(formatDateFr('2026-12-01'), 'mardi 1 décembre 2026');
  assertEqual(formatDateShort('2026-11-01'), '01/11/2026');
  assertEqual(formatMonthFr('2026-12'), 'décembre 2026');
});

test('dates: dateOfIso gives the local date of a timestamp', () => {
  assertEqual(dateOfIso('2026-11-28T09:00:00'), '2026-11-28');
});
