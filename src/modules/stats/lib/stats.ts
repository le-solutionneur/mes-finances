import { addDays, addMonths, dateOfIso, monthRange } from '@/shared/lib/dates';
import { periodTotals, totalBalance } from '@/modules/accounts/lib/balances';
import type { Account, Category, Transaction } from '@/shared/lib/finance';

function expensesIn(transactions: Transaction[], ym: string): Transaction[] {
  const { start, end } = monthRange(ym);
  return transactions.filter((t) => t.type === 'expense' && t.date >= start && t.date <= end);
}

export function expenseByCategory(transactions: Transaction[], ym: string) {
  const sums = new Map<string, number>();
  let total = 0;
  for (const t of expensesIn(transactions, ym)) {
    sums.set(t.categoryId as string, (sums.get(t.categoryId as string) || 0) + t.amount);
    total += t.amount;
  }
  return [...sums.entries()].map(([categoryId, amount]) => ({ categoryId, amount, share: amount / total })).sort((a, b) => b.amount - a.amount);
}

export function categoryAverage(transactions: Transaction[], categoryId: string, ym: string, n = 3): number {
  let sum = 0;
  for (let i = 1; i <= n; i++) for (const t of expensesIn(transactions, addMonths(ym, -i))) if (t.categoryId === categoryId) sum += t.amount;
  return Math.round(sum / n);
}

export function monthlySeries(transactions: Transaction[], endYm: string, n = 12) {
  const out: { ym: string; income: number; expense: number; net: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const { start, end } = monthRange(ym);
    out.push({ ym, ...periodTotals(transactions, start, end) });
  }
  return out;
}

export function balanceSeries(accounts: Account[], transactions: Transaction[], endYm: string, today: string, n = 12) {
  const out: { ym: string; balance: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const { end } = monthRange(ym);
    out.push({ ym, balance: totalBalance(accounts, transactions, { asOf: end < today ? end : today, includeArchived: true }) });
  }
  return out;
}

export function topCategories(transactions: Transaction[], kind: 'expense' | 'income', categoriesById: Map<string, Category>, today: string, n = 8, days = 90): string[] {
  const since = addDays(today, -days);
  const usage = new Map<string, { count: number; last: string }>();
  for (const t of transactions) {
    if (t.type !== kind || t.date <= since || t.date > today || !t.categoryId) continue;
    const c = categoriesById.get(t.categoryId);
    if (!c || c.archived || c.kind !== kind) continue;
    const u = usage.get(t.categoryId) || { count: 0, last: '' };
    u.count += 1;
    if (t.date > u.last) u.last = t.date;
    usage.set(t.categoryId, u);
  }
  return [...usage.entries()].sort((a, b) => b[1].count - a[1].count || b[1].last.localeCompare(a[1].last)).slice(0, n).map(([id]) => id);
}

// Earliest account start date or operation date.
export function firstTrackedDate(accounts: Pick<Account, 'startDate'>[], transactions: Pick<Transaction, 'date'>[]): string | null {
  let first: string | null = null;
  for (const d of [...accounts.map((a) => a.startDate), ...transactions.map((t) => t.date)]) if (d && (!first || d < first)) first = d;
  return first;
}

// First month with something to show.
export function firstTrackedMonth(accounts: Pick<Account, 'startDate'>[], transactions: Pick<Transaction, 'date'>[]): string | null {
  const first = firstTrackedDate(accounts, transactions);
  return first ? first.slice(0, 7) : null;
}

export function lastEntryDate(transactions: Pick<Transaction, 'createdAt'>[]): string | null {
  let last: string | null = null;
  for (const t of transactions) {
    if (!t.createdAt) continue;
    const d = dateOfIso(t.createdAt);
    if (!last || d > last) last = d;
  }
  return last;
}
