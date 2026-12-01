import { daysInMonth, monthOf, monthRange } from '@/shared/lib/dates';
import type { Budget, Category, Transaction } from '@/shared/lib/finance';

export type BudgetLevel = 'ok' | 'warn' | 'over';
export interface BudgetLine { categoryId: string; budget: number; spent: number; remaining: number; ratio: number; level: BudgetLevel; pace: number }

// A budget record applies from its month onwards, until a later record replaces it (amount 0 ends it).
export function budgetFor(budgets: Budget[], categoryId: string, ym: string): number {
  let best: Budget | null = null;
  for (const b of budgets) {
    if (b.categoryId !== categoryId || b.month > ym) continue;
    if (!best || b.month > best.month) best = b;
  }
  return best ? best.amount : 0;
}

export function monthPace(ym: string, today: string): number {
  const current = monthOf(today);
  if (ym < current) return 1;
  if (ym > current) return 0;
  return Number(today.slice(8, 10)) / daysInMonth(ym);
}

const levelOf = (ratio: number): BudgetLevel => (ratio < 0.8 ? 'ok' : ratio <= 1 ? 'warn' : 'over');

interface StatusArgs { budgets: Budget[]; categories: Category[]; transactions: Transaction[]; ym: string; today: string }

export function budgetStatus({ budgets, categories, transactions, ym, today }: StatusArgs): BudgetLine[] {
  const { start, end } = monthRange(ym);
  const spentBy = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.date < start || tx.date > end || !tx.categoryId) continue;
    spentBy.set(tx.categoryId, (spentBy.get(tx.categoryId) || 0) + tx.amount);
  }
  const pace = monthPace(ym, today);
  const items: BudgetLine[] = [];
  for (const c of categories) {
    if (c.kind !== 'expense' || c.archived) continue;
    const budget = budgetFor(budgets, c.id, ym);
    if (budget <= 0) continue;
    const spent = spentBy.get(c.id) || 0;
    const ratio = spent / budget;
    items.push({ categoryId: c.id, budget, spent, remaining: budget - spent, ratio, level: levelOf(ratio), pace });
  }
  return items.sort((a, b) => b.ratio - a.ratio);
}

export function budgetAlerts(args: StatusArgs): BudgetLine[] {
  return budgetStatus(args).filter((s) => s.level !== 'ok');
}
