// Balances are always recomputed from the initial balances and the operations (spec §8).
import type { Account, Transaction } from '@/shared/lib/finance';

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
