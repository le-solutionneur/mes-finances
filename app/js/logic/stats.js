import { addDays, addMonths, dateOfIso, monthRange } from './dates.js';
import { periodTotals, totalBalance } from './balances.js';

function expensesIn(transactions, ym) {
  const { start, end } = monthRange(ym);
  return transactions.filter((t) => t.type === 'expense' && t.date >= start && t.date <= end);
}

export function expenseByCategory(transactions, ym) {
  const sums = new Map();
  let total = 0;
  for (const t of expensesIn(transactions, ym)) {
    sums.set(t.categoryId, (sums.get(t.categoryId) || 0) + t.amount);
    total += t.amount;
  }
  return [...sums.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: amount / total }))
    .sort((a, b) => b.amount - a.amount);
}

export function categoryAverage(transactions, categoryId, ym, n = 3) {
  let sum = 0;
  for (let i = 1; i <= n; i++) {
    for (const t of expensesIn(transactions, addMonths(ym, -i))) {
      if (t.categoryId === categoryId) sum += t.amount;
    }
  }
  return Math.round(sum / n);
}

export function monthlySeries(transactions, endYm, n = 12) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const { start, end } = monthRange(ym);
    out.push({ ym, ...periodTotals(transactions, start, end) });
  }
  return out;
}

export function balanceSeries(accounts, transactions, endYm, today, n = 12) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const { end } = monthRange(ym);
    const asOf = end < today ? end : today;
    out.push({ ym, balance: totalBalance(accounts, transactions, { asOf, includeArchived: true }) });
  }
  return out;
}

export function topCategories(transactions, kind, categoriesById, today, n = 8, days = 90) {
  const since = addDays(today, -days);
  const usage = new Map();
  for (const t of transactions) {
    if (t.type !== kind || t.date <= since || t.date > today) continue;
    const c = categoriesById.get(t.categoryId);
    if (!c || c.archived || c.kind !== kind) continue;
    const u = usage.get(t.categoryId) || { count: 0, last: '' };
    u.count += 1;
    if (t.date > u.last) u.last = t.date;
    usage.set(t.categoryId, u);
  }
  return [...usage.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].last.localeCompare(a[1].last))
    .slice(0, n)
    .map(([id]) => id);
}

// First month with something to show: the earliest account start date or operation date.
export function firstTrackedMonth(accounts, transactions) {
  let first = null;
  for (const d of [...accounts.map((a) => a.startDate), ...transactions.map((t) => t.date)]) {
    if (d && (!first || d < first)) first = d;
  }
  return first ? first.slice(0, 7) : null;
}

export function lastEntryDate(transactions) {
  let last = null;
  for (const t of transactions) {
    if (!t.createdAt) continue;
    const d = dateOfIso(t.createdAt);
    if (!last || d > last) last = d;
  }
  return last;
}
