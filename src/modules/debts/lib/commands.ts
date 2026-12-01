import { ValidationError, type Change, type Debt, type Env, type FinanceData, type Transaction } from '@/shared/lib/finance';
import { applyChange, find, newChange, stamp, type Command } from '@/shared/lib/change';
import { isValidISODate } from '@/shared/lib/dates';
import { MAX_AMOUNT } from '@/shared/lib/money';
import { checkTx, newTransaction, pickTx } from '@/modules/transactions/lib/commands';
import { debtStatus, openingDirection, repaymentDirection } from './debts';

const isAmount = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_AMOUNT;

// Keeps closedAt in line with what is still owed once `change` is applied.
function withClosedSync(data: FinanceData, env: Env, change: Change, debtId: string): Change {
  const after = applyChange(data, change);
  const debt = find(after.debts, debtId);
  const { remaining } = debtStatus(debt, after.transactions, env.today);
  if (remaining === 0 && !debt.closedAt) change.puts.push({ store: 'debts', rec: stamp(env, { ...debt, closedAt: env.now }, debt) });
  if (remaining > 0 && debt.closedAt) {
    const reopened = stamp(env, { ...debt }, debt);
    delete reopened.closedAt;
    change.puts.push({ store: 'debts', rec: reopened });
  }
  return change;
}

export interface DebtInput {
  direction: Debt['direction']; person: string; amount: number | null; date: string; dueDate?: string; note?: string; accountId?: string; affectsAccounts: boolean;
}

export const createDebt: Command<DebtInput, Debt> = (data, env, input) => {
  const person = String(input.person || '').trim();
  if (!person) throw new ValidationError('Indique le nom de la personne.');
  if (!isAmount(input.amount)) throw new ValidationError('Saisis un montant supérieur à zéro.');
  if (!isValidISODate(input.date)) throw new ValidationError('Date invalide.');
  const debt = stamp(env, {
    direction: input.direction === 'borrowed' ? 'borrowed' : 'lent', person, amount: input.amount as number, date: input.date,
    dueDate: input.dueDate || undefined, note: String(input.note || '').trim(), accountId: input.accountId, affectsAccounts: !!input.affectsAccounts,
  } as Debt);
  const change = newChange<Debt>();
  change.puts.push({ store: 'debts', rec: debt });
  if (debt.affectsAccounts) {
    const opening = newTransaction(data, env, {
      type: 'debt', direction: openingDirection(debt), amount: debt.amount, date: debt.date, accountId: debt.accountId,
      debtId: debt.id, note: debt.direction === 'lent' ? `Prêt à ${person}` : `Emprunt à ${person}`,
    });
    change.puts.push({ store: 'transactions', rec: opening });
  }
  change.result = debt;
  return change;
};

export const addRepayment: Command<{ debtId: string; amount: number; date: string; accountId?: string; note?: string }, Transaction> = (data, env, input) => {
  const debt = find(data.debts, input.debtId);
  const { remaining } = debtStatus(debt, data.transactions, env.today);
  if (isAmount(input.amount) && input.amount > remaining) throw new ValidationError('Le remboursement dépasse le reste dû.');
  const tx = newTransaction(data, env, {
    type: 'debt', direction: repaymentDirection(debt), amount: input.amount, date: input.date, accountId: input.accountId,
    debtId: debt.id, note: input.note || `Remboursement — ${debt.person}`,
  });
  const change = newChange<Transaction>();
  change.puts.push({ store: 'transactions', rec: tx });
  change.result = tx;
  return withClosedSync(data, env, change, debt.id) as Change<Transaction>;
};

export const deleteDebtMovement: Command<{ id: string }> = (data, env, { id }) => {
  const tx = find(data.transactions, id);
  const debt = find(data.debts, tx.debtId);
  if (tx.direction !== repaymentDirection(debt)) throw new ValidationError('Pour annuler le prêt lui-même, supprime-le en entier.');
  return withClosedSync(data, env, { puts: [], deletes: [{ store: 'transactions', id }] }, debt.id);
};

export const updateDebt: Command<{ id: string; person: string; amount: number | null; dueDate?: string; note?: string }, Debt> = (data, env, input) => {
  const debt = find(data.debts, input.id);
  const person = String(input.person || '').trim();
  if (!person) throw new ValidationError('Indique le nom de la personne.');
  if (!isAmount(input.amount)) throw new ValidationError('Saisis un montant supérieur à zéro.');
  const amount = input.amount as number;
  const { repaid } = debtStatus(debt, data.transactions, env.today);
  if (amount < repaid) throw new ValidationError('Le montant ne peut pas être inférieur à ce qui a déjà été remboursé.');
  if (input.dueDate && !isValidISODate(input.dueDate)) throw new ValidationError('Date invalide.');
  const updated = stamp(env, { ...debt, person, amount, dueDate: input.dueDate || undefined, note: String(input.note ?? debt.note ?? '').trim() }, debt);
  const change = newChange<Debt>();
  change.puts.push({ store: 'debts', rec: updated });
  // The opening account movement follows the corrected amount.
  const opening = data.transactions.find((t) => t.debtId === debt.id && t.direction === openingDirection(debt));
  if (opening && opening.amount !== amount) {
    const fixed = stamp(env, pickTx({ ...opening, amount }), opening);
    checkTx(data, env, fixed);
    change.puts.push({ store: 'transactions', rec: fixed });
  }
  withClosedSync(data, env, change, debt.id);
  change.result = find(applyChange(data, change).debts, debt.id);
  return change;
};

export const deleteDebt: Command<{ id: string }> = (data, _env, { id }) => {
  find(data.debts, id);
  return {
    puts: [],
    deletes: [...data.transactions.filter((t) => t.debtId === id).map((t) => ({ store: 'transactions' as const, id: t.id })), { store: 'debts', id }],
  };
};
