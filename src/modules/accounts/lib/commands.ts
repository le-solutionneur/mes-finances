import { ValidationError, type Account, type Transaction } from '@/shared/lib/finance';
import { find, newChange, reorderChange, stamp, type Command } from '@/shared/lib/change';
import { formatDateShort, isValidISODate } from '@/shared/lib/dates';
import { MAX_AMOUNT } from '@/shared/lib/money';
import { newTransaction } from '@/modules/transactions/lib/commands';
import { accountBalances } from './balances';

export interface AccountInput { id?: string; name: string; type: Account['type']; initialBalance: number; startDate: string; color?: string }

export const saveAccount: Command<AccountInput, Account> = (data, env, input) => {
  const name = String(input.name || '').trim();
  if (!name) throw new ValidationError('Donne un nom au compte.');
  if (!Number.isInteger(input.initialBalance) || Math.abs(input.initialBalance) > MAX_AMOUNT) throw new ValidationError('Saisis un montant valide.');
  if (!isValidISODate(input.startDate)) throw new ValidationError('Date invalide.');
  if (input.startDate > env.today) throw new ValidationError('La date ne peut pas être dans le futur.');
  const existing = input.id ? find(data.accounts, input.id) : undefined;
  if (existing) {
    const first = data.transactions.filter((t) => t.accountId === existing.id || t.toAccountId === existing.id)
      .reduce<string | null>((min, t) => (!min || t.date < min ? t.date : min), null);
    if (first && input.startDate > first) {
      throw new ValidationError(`La date de début doit précéder la première opération du compte (${formatDateShort(first)}).`);
    }
  }
  const orders = data.accounts.map((a) => a.order ?? 0);
  const rec = stamp(env, {
    ...(existing || { archived: false, order: orders.length ? Math.max(...orders) + 1 : 0 }),
    name, type: input.type || 'other', initialBalance: input.initialBalance, startDate: input.startDate,
    color: input.color || existing?.color || '#0f766e',
  } as Account, existing);
  return { puts: [{ store: 'accounts', rec }], deletes: [], result: rec };
};

export const archiveAccount: Command<{ id: string }> = (data, env, { id }) => {
  const account = find(data.accounts, id);
  if (accountBalances(data.accounts, data.transactions).get(id) !== 0) {
    throw new ValidationError("Le solde du compte doit être à zéro pour l'archiver.");
  }
  return { puts: [{ store: 'accounts', rec: stamp(env, { ...account, archived: true }, account) }], deletes: [] };
};

export const unarchiveAccount: Command<{ id: string }> = (data, env, { id }) => {
  const account = find(data.accounts, id);
  return { puts: [{ store: 'accounts', rec: stamp(env, { ...account, archived: false }, account) }], deletes: [] };
};

export const reorderAccount: Command<{ id: string; delta: number }> = (data, env, { id, delta }) => reorderChange(data.accounts, 'accounts', id, delta, env);

// Records the gap with the real balance as an « adjustment » (excluded from expenses and income).
export const adjustBalance: Command<{ accountId: string; realBalance: number; date: string }, Transaction | null> = (data, env, { accountId, realBalance, date }) => {
  if (!Number.isInteger(realBalance)) throw new ValidationError('Saisis un montant valide.');
  const gap = realBalance - (accountBalances(data.accounts, data.transactions).get(accountId) as number);
  const change = newChange<Transaction | null>();
  change.result = null;
  if (gap === 0) return change;
  const tx = newTransaction(data, env, { type: 'adjustment', direction: gap > 0 ? 'in' : 'out', amount: Math.abs(gap), accountId, date, note: 'Correction du solde' });
  change.puts.push({ store: 'transactions', rec: tx });
  change.result = tx;
  return change;
};
