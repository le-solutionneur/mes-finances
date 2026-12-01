// A loan's account movements are 'debt' transactions linked by debtId (spec §5.10).
// Opening: out when I lend, in when I borrow. Repayments go the other way.
import type { Debt, Direction, Transaction } from '@/shared/lib/finance';

type DebtLike = Pick<Debt, 'id' | 'direction' | 'amount' | 'dueDate'>;

export const repaymentDirection = (debt: Pick<Debt, 'direction'>): Direction => (debt.direction === 'lent' ? 'in' : 'out');
export const openingDirection = (debt: Pick<Debt, 'direction'>): Direction => (debt.direction === 'lent' ? 'out' : 'in');

export function debtStatus(debt: DebtLike, transactions: Pick<Transaction, 'type' | 'debtId' | 'direction' | 'amount'>[], today: string) {
  const dir = repaymentDirection(debt);
  let repaid = 0;
  for (const tx of transactions) if (tx.type === 'debt' && tx.debtId === debt.id && tx.direction === dir) repaid += tx.amount;
  const remaining = Math.max(0, debt.amount - repaid);
  const closed = remaining === 0;
  const overdue = !closed && !!debt.dueDate && debt.dueDate < today;
  return { repaid, remaining, closed, overdue };
}

export function debtSummary(debts: DebtLike[], transactions: Pick<Transaction, 'type' | 'debtId' | 'direction' | 'amount'>[]) {
  let owedToMe = 0;
  let iOwe = 0;
  for (const d of debts) {
    const { remaining } = debtStatus(d, transactions, '0000-00-00');
    if (d.direction === 'lent') owedToMe += remaining;
    else iOwe += remaining;
  }
  return { owedToMe, iOwe };
}
