// Balances are always recomputed from the initial balances and the operations (spec §8).
import type { Account, Transaction } from '@/shared/lib/finance';
import { addDays } from '@/shared/lib/dates';

export interface Effect { accountId: string; delta: number }

export function txEffects(tx: Transaction): Effect[] {
  switch (tx.type) {
    case 'expense':
      return [{ accountId: tx.accountId, delta: -tx.amount }];
    case 'income':
      return [{ accountId: tx.accountId, delta: tx.amount }];
    case 'transfer':
      return [{ accountId: tx.accountId, delta: -tx.amount }, { accountId: tx.toAccountId as string, delta: tx.amount }];
    case 'adjustment':
    case 'debt':
      return [{ accountId: tx.accountId, delta: tx.direction === 'in' ? tx.amount : -tx.amount }];
    default:
      return [];
  }
}

export function accountBalances(accounts: Account[], transactions: Transaction[], asOf?: string): Map<string, number> {
  const result = new Map<string, number>();
  for (const a of accounts) result.set(a.id, !asOf || a.startDate <= asOf ? a.initialBalance || 0 : 0);
  for (const tx of transactions) {
    if (asOf && tx.date > asOf) continue;
    for (const { accountId, delta } of txEffects(tx)) {
      if (result.has(accountId)) result.set(accountId, (result.get(accountId) as number) + delta);
    }
  }
  return result;
}

export function totalBalance(accounts: Account[], transactions: Transaction[], { asOf, includeArchived = false }: { asOf?: string; includeArchived?: boolean } = {}): number {
  const balances = accountBalances(accounts, transactions, asOf);
  let total = 0;
  for (const a of accounts) if (includeArchived || !a.archived) total += balances.get(a.id) as number;
  return total;
}

export function periodTotals(transactions: Transaction[], start: string, end: string): { income: number; expense: number; net: number } {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.date < start || tx.date > end) continue;
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}

// Daily total over the last `days` days (today last) and what moved since the 1st of the month.
// Initial balances count from the start, so opening an account never reads as a gain.
export function balanceTrend(accounts: Account[], transactions: Transaction[], today: string, days = 30): { points: number[]; monthDelta: number } {
  const live = new Set(accounts.filter((a) => !a.archived).map((a) => a.id));
  const first = addDays(today, -(days - 1));
  const monthStart = `${today.slice(0, 8)}01`;
  const byDay = new Map<string, number>();
  let monthDelta = 0;
  for (const tx of transactions) {
    if (tx.date > today) continue;
    let delta = 0;
    for (const e of txEffects(tx)) if (live.has(e.accountId)) delta += e.delta;
    if (!delta) continue;
    if (tx.date >= monthStart) monthDelta += delta;
    if (tx.date > first) byDay.set(tx.date, (byDay.get(tx.date) ?? 0) + delta);
  }
  const points: number[] = [];
  let value = totalBalance(accounts, transactions, { asOf: today });
  for (let i = 0; i < days; i++) {
    const day = addDays(today, -i);
    points.unshift(value);
    value -= byDay.get(day) ?? 0;
  }
  return { points, monthDelta };
}
