import { addDays, addMonths, daysInMonth, monthOf, weekdayOf, DAY_NAMES, MONTH_NAMES } from '@/shared/lib/dates';
import type { RecurringRule } from '@/shared/lib/finance';

type RuleDates = Pick<RecurringRule, 'freq' | 'day' | 'weekday' | 'month' | 'startDate' | 'endDate'>;
type ActiveRule = RuleDates & Pick<RecurringRule, 'active' | 'lastHandledDate'> & { id?: string };

const pad = (n: number) => String(n).padStart(2, '0');
const dayIn = (ym: string, day: number) => `${ym}-${pad(Math.min(day, daysInMonth(ym)))}`;

// Dates of the rule in ]afterExclusive, untilInclusive], within [startDate, endDate].
export function occurrencesBetween(rule: RuleDates, afterExclusive: string, untilInclusive: string): string[] {
  let from = addDays(afterExclusive, 1);
  if (rule.startDate > from) from = rule.startDate;
  let to = untilInclusive;
  if (rule.endDate && rule.endDate < to) to = rule.endDate;
  if (from > to) return [];
  const out: string[] = [];
  const keep = (d: string) => { if (d >= from && d <= to) out.push(d); };
  if (rule.freq === 'monthly') {
    for (let ym = monthOf(from); ym <= monthOf(to); ym = addMonths(ym, 1)) keep(dayIn(ym, rule.day as number));
  } else if (rule.freq === 'weekly') {
    for (let d = addDays(from, ((rule.weekday as number) - weekdayOf(from) + 7) % 7); d <= to; d = addDays(d, 7)) out.push(d);
  } else if (rule.freq === 'yearly') {
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) keep(dayIn(`${y}-${pad(rule.month as number)}`, rule.day as number));
  }
  return out;
}

export function dueOccurrences(rule: ActiveRule, today: string): string[] {
  if (!rule.active) return [];
  return occurrencesBetween(rule, rule.lastHandledDate || addDays(rule.startDate, -1), today);
}

// The occurrence to deal with next: the oldest one still due, otherwise the next one to come (or null).
export function nextOccurrence(rule: ActiveRule, today: string): string | null {
  const due = dueOccurrences(rule, today);
  if (due.length) return due[0];
  const after = rule.lastHandledDate && rule.lastHandledDate > today ? rule.lastHandledDate : today;
  return occurrencesBetween(rule, after, addDays(after, 400))[0] || null;
}

export function pendingList(rules: (ActiveRule & { id: string })[], today: string): { ruleId: string; date: string; count: number }[] {
  const items: { ruleId: string; date: string; count: number }[] = [];
  for (const rule of rules) {
    const due = dueOccurrences(rule, today);
    if (due.length) items.push({ ruleId: rule.id, date: due[0], count: due.length });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.ruleId.localeCompare(b.ruleId));
}

const ordinal = (day?: number) => (day === 1 ? '1er' : String(day));

export function describeRule(rule: Pick<RecurringRule, 'freq' | 'day' | 'weekday' | 'month'>): string {
  if (rule.freq === 'monthly') return `Tous les mois, le ${ordinal(rule.day)}`;
  if (rule.freq === 'weekly') return `Toutes les semaines, le ${DAY_NAMES[(rule.weekday as number) - 1]}`;
  if (rule.freq === 'yearly') return `Tous les ans, le ${ordinal(rule.day)} ${MONTH_NAMES[(rule.month as number) - 1]}`;
  return '';
}

// Fields of the other frequencies get a sensible value, so switching frequency never leaves one undefined.
export function withFrequencyDefaults<T extends { day?: number; weekday?: number; month?: number }>(form: T, today: string): T {
  return {
    ...form,
    day: form.day ?? Number(today.slice(8, 10)),
    weekday: form.weekday ?? weekdayOf(today),
    month: form.month ?? Number(today.slice(5, 7)),
  };
}
