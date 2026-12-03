// Commands on operations (expense, income, transfer + fees). Pure: they return what to write.
import { ValidationError, type Change, type Env, type FinanceData, type Transaction } from '@/shared/lib/finance';
import { find, newChange, stamp, type Command } from '@/shared/lib/change';
import { accountsById } from '@/modules/accounts/lib/selectors';
import { categoriesById, feesCategoryId } from '@/modules/categories/lib/selectors';
import { validateTransaction } from './validate';

const TX_FIELDS = ['id', 'type', 'date', 'amount', 'accountId', 'toAccountId', 'categoryId', 'direction', 'note',
  'linkedId', 'debtId', 'recurringId', 'createdAt', 'updatedAt'] as const;

export type TxInput = Partial<Transaction>;
export interface TransferInput { fromId?: string; toId?: string; amount: number | null; fee?: number; date: string; note?: string }

export function pickTx(input: TxInput): Transaction {
  const tx: Record<string, unknown> = {};
  for (const k of TX_FIELDS) if (input[k] !== undefined) tx[k] = input[k];
  tx.note = String(input.note ?? '').trim();
  return tx as unknown as Transaction;
}

export function checkTx(data: FinanceData, env: Env, tx: Partial<Transaction>): void {
  const error = validateTransaction(tx, { accountsById: accountsById(data), categoriesById: categoriesById(data), today: env.today });
  if (error) throw new ValidationError(error);
}

// A validated new transaction (used by other modules: recurring, debts, accounts).
export function newTransaction(data: FinanceData, env: Env, input: TxInput): Transaction {
  const tx = stamp(env, pickTx({ ...input, id: undefined }));
  checkTx(data, env, tx);
  return tx;
}

export const addTransaction: Command<TxInput, Transaction> = (data, env, input) => {
  const tx = newTransaction(data, env, input);
  return { puts: [{ store: 'transactions', rec: tx }], deletes: [], result: tx };
};

export const updateTransaction: Command<{ id: string; patch: TxInput }, Transaction> = (data, env, { id, patch }) => {
  const existing = find(data.transactions, id);
  const tx = stamp(env, pickTx({ ...existing, ...patch, id }), existing);
  checkTx(data, env, tx);
  return { puts: [{ store: 'transactions', rec: tx }], deletes: [], result: tx };
};

// An operation and the one linked to it (a transfer and its fee), as they are before a deletion.
export function withLinked(data: FinanceData, id: string): Transaction[] {
  const tx = find(data.transactions, id);
  const linked = tx.linkedId ? data.transactions.find((t) => t.id === tx.linkedId) : undefined;
  return linked ? [tx, linked] : [tx];
}

// Undo of a deletion: writes the operations back exactly as they were.
export const restoreTransactions: Command<{ txs: Transaction[] }> = (_data, _env, { txs }) => ({
  puts: txs.map((rec) => ({ store: 'transactions' as const, rec })), deletes: [],
});

export const deleteTransaction: Command<{ id: string }> = (data, _env, { id }) => {
  const tx = find(data.transactions, id);
  const change = newChange();
  change.deletes.push({ store: 'transactions', id });
  if (tx.linkedId && data.transactions.some((t) => t.id === tx.linkedId)) change.deletes.push({ store: 'transactions', id: tx.linkedId });
  return change;
};

function buildTransfer(data: FinanceData, env: Env, input: TransferInput, existing?: Transaction) {
  const transfer = stamp(env, pickTx({
    ...(existing || {}), type: 'transfer', accountId: input.fromId, toAccountId: input.toId, amount: input.amount as number,
    date: input.date, note: input.note, linkedId: undefined,
  }), existing);
  delete transfer.linkedId;
  checkTx(data, env, transfer);
  let feeTx: Transaction | null = null;
  if (input.fee) {
    const oldFee = existing?.linkedId ? data.transactions.find((t) => t.id === existing.linkedId) : undefined;
    // Fees are an expense « Frais » paid from the source account, linked both ways to the transfer.
    feeTx = stamp(env, {
      ...(oldFee || {}), type: 'expense' as const, accountId: input.fromId as string, categoryId: feesCategoryId(data), amount: input.fee,
      date: input.date, note: 'Frais de transfert', linkedId: transfer.id,
    }, oldFee);
    checkTx(data, env, feeTx);
    transfer.linkedId = feeTx.id;
  }
  return { transfer, feeTx };
}

export const addTransfer: Command<TransferInput, { transfer: Transaction; feeTx: Transaction | null }> = (data, env, input) => {
  const { transfer, feeTx } = buildTransfer(data, env, input);
  const change: Change<{ transfer: Transaction; feeTx: Transaction | null }> = newChange();
  change.puts.push({ store: 'transactions', rec: transfer });
  if (feeTx) change.puts.push({ store: 'transactions', rec: feeTx });
  change.result = { transfer, feeTx };
  return change;
};

export const updateTransfer: Command<TransferInput & { id: string }, { transfer: Transaction; feeTx: Transaction | null }> = (data, env, input) => {
  const existing = find(data.transactions, input.id);
  const { transfer, feeTx } = buildTransfer(data, env, input, existing);
  const change: Change<{ transfer: Transaction; feeTx: Transaction | null }> = newChange();
  change.puts.push({ store: 'transactions', rec: transfer });
  if (feeTx) change.puts.push({ store: 'transactions', rec: feeTx });
  else if (existing.linkedId && data.transactions.some((t) => t.id === existing.linkedId)) change.deletes.push({ store: 'transactions', id: existing.linkedId });
  change.result = { transfer, feeTx };
  return change;
};
