import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { keypadPress } from '@/shared/lib/money';
import { monthOf, today as todayFn } from '@/shared/lib/dates';
import { activeCategories } from '@/modules/categories/lib/selectors';
import { budgetFor, budgetStatus } from '../lib/budgets';
import { setBudget } from '../lib/commands';

export function useBudgets() {
  const data = useData();
  const today = todayFn();
  const current = monthOf(today);
  const [ym, setYm] = useState(current);
  const view = useMemo(() => {
    const status = budgetStatus({ budgets: data.budgets, categories: data.categories, transactions: data.transactions, ym, today });
    const budgeted = new Set(status.map((s) => s.categoryId));
    const cats = new Map(data.categories.map((c) => [c.id, c]));
    const totalBudget = status.reduce((t, s) => t + s.budget, 0);
    const totalSpent = status.reduce((t, s) => t + s.spent, 0);
    const ratio = totalBudget ? totalSpent / totalBudget : 0;
    return {
      lines: status.map((s) => ({ ...s, category: cats.get(s.categoryId)!, current: budgetFor(data.budgets, s.categoryId, ym) })),
      others: activeCategories(data, 'expense').filter((c) => !budgeted.has(c.id)),
      totals: { budget: totalBudget, spent: totalSpent, ratio, level: ratio < 0.8 ? 'ok' as const : ratio <= 1 ? 'warn' as const : 'over' as const, pace: status[0]?.pace ?? 0 },
    };
  }, [data, ym, today]);
  return { ym, setYm, isCurrent: ym === current, editable: ym >= current, ...view };
}

export function useBudgetForm(categoryId: string, ym: string, current: number) {
  const [amount, setAmount] = useState(current ? String(current) : '');
  const save = useAction(setBudget);
  return {
    amount, error: save.error,
    press: (k: string) => setAmount((a) => keypadPress(a, k)),
    save: async (value = Number(amount || 0)) => (await save.run({ categoryId, ym, amount: value })).ok,
  };
}
