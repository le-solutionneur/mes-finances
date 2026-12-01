import { monthRange } from '@/shared/lib/dates';
import type { Transaction, TxType } from '@/shared/lib/finance';

export interface TxFilters { ym: string; accountId?: string; categoryId?: string; type?: TxType | ''; query?: string }

const norm = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterTransactions(transactions: Transaction[], { ym, accountId, categoryId, type, query }: TxFilters): Transaction[] {
  const { start, end } = monthRange(ym);
  const q = norm(query).trim();
  return transactions
    .filter((t) => t.date >= start && t.date <= end
      && (!accountId || t.accountId === accountId || t.toAccountId === accountId)
      && (!categoryId || t.categoryId === categoryId)
      && (!type || t.type === type)
      && (!q || norm(t.note).includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
}

// Expects transactions already sorted by date; total = income − expense of the day.
export function groupByDay(transactions: Transaction[]): { date: string; total: number; items: Transaction[] }[] {
  const groups: { date: string; total: number; items: Transaction[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  for (const t of transactions) {
    if (!current || current.date !== t.date) {
      current = { date: t.date, total: 0, items: [] };
      groups.push(current);
    }
    current.items.push(t);
    if (t.type === 'income') current.total += t.amount;
    else if (t.type === 'expense') current.total -= t.amount;
  }
  return groups;
}

// Transfer fees are shown inside their transfer when both are in the list.
export function foldFees(items: Transaction[]): { tx: Transaction; fee?: Transaction }[] {
  const ids = new Set(items.map((t) => t.id));
  const isFolded = (t: Transaction) => t.type === 'expense' && !!t.linkedId && ids.has(t.linkedId);
  const fees = new Map(items.filter(isFolded).map((t) => [t.linkedId as string, t]));
  return items.filter((t) => !isFolded(t)).map((t) => ({ tx: t, fee: fees.get(t.id) }));
}
