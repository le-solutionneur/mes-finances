import { addDays, addMonths, daysInMonth, monthOf, weekdayOf, DAY_NAMES, MONTH_NAMES } from './dates.js';

const pad = (n) => String(n).padStart(2, '0');
const dayIn = (ym, day) => `${ym}-${pad(Math.min(day, daysInMonth(ym)))}`;

// Dates of the rule in ]afterExclusive, untilInclusive], within [startDate, endDate].
export function occurrencesBetween(rule, afterExclusive, untilInclusive) {
  let from = addDays(afterExclusive, 1);
  if (rule.startDate > from) from = rule.startDate;
  let to = untilInclusive;
  if (rule.endDate && rule.endDate < to) to = rule.endDate;
  if (from > to) return [];

  const out = [];
  const keep = (d) => {
    if (d >= from && d <= to) out.push(d);
  };
  if (rule.freq === 'monthly') {
    for (let ym = monthOf(from); ym <= monthOf(to); ym = addMonths(ym, 1)) keep(dayIn(ym, rule.day));
  } else if (rule.freq === 'weekly') {
    let d = addDays(from, (rule.weekday - weekdayOf(from) + 7) % 7);
    for (; d <= to; d = addDays(d, 7)) out.push(d);
  } else if (rule.freq === 'yearly') {
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      keep(dayIn(`${y}-${pad(rule.month)}`, rule.day));
    }
  }
  return out;
}

export function dueOccurrences(rule, today) {
  if (!rule.active) return [];
  const after = rule.lastHandledDate || addDays(rule.startDate, -1);
  return occurrencesBetween(rule, after, today);
}

// The occurrence to deal with next: the oldest one still due, otherwise the next one to come (or null).
export function nextOccurrence(rule, today) {
  const due = dueOccurrences(rule, today);
  if (due.length) return due[0];
  const after = rule.lastHandledDate && rule.lastHandledDate > today ? rule.lastHandledDate : today;
  return occurrencesBetween(rule, after, addDays(after, 400))[0] || null;
}

export function pendingList(rules, today) {
  const items = [];
  for (const rule of rules) {
    const due = dueOccurrences(rule, today);
    if (due.length) items.push({ ruleId: rule.id, date: due[0], count: due.length });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.ruleId.localeCompare(b.ruleId));
}

const ordinal = (day) => (day === 1 ? '1er' : String(day));

export function describeRule(rule) {
  if (rule.freq === 'monthly') return `Tous les mois, le ${ordinal(rule.day)}`;
  if (rule.freq === 'weekly') return `Toutes les semaines, le ${DAY_NAMES[rule.weekday - 1]}`;
  if (rule.freq === 'yearly') return `Tous les ans, le ${ordinal(rule.day)} ${MONTH_NAMES[rule.month - 1]}`;
  return '';
}
