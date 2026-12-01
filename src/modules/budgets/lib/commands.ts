import { ValidationError, type Budget } from '@/shared/lib/finance';
import { stamp, type Command } from '@/shared/lib/change';
import { MAX_AMOUNT } from '@/shared/lib/money';

// One record per category and month; it applies from that month on (0 ends the budget).
export const setBudget: Command<{ categoryId: string; ym: string; amount: number }, Budget> = (data, env, { categoryId, ym, amount }) => {
  if (!Number.isInteger(amount) || amount < 0 || amount > MAX_AMOUNT) throw new ValidationError('Saisis un montant valide.');
  const existing = data.budgets.find((b) => b.categoryId === categoryId && b.month === ym);
  const rec = stamp(env, { ...(existing || {}), categoryId, month: ym, amount }, existing);
  return { puts: [{ store: 'budgets', rec }], deletes: [], result: rec };
};
