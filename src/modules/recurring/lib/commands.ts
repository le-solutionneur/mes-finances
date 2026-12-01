import { ValidationError, type FinanceData, type RecurringRule, type Transaction } from '@/shared/lib/finance';
import { find, stamp, type Command } from '@/shared/lib/change';
import { isValidISODate } from '@/shared/lib/dates';
import { MAX_AMOUNT } from '@/shared/lib/money';
import { accountsById } from '@/modules/accounts/lib/selectors';
import { categoriesById } from '@/modules/categories/lib/selectors';
import { newTransaction } from '@/modules/transactions/lib/commands';
import { dueOccurrences } from './recurring';

const isAmount = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_AMOUNT;
const inRange = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

export type RuleInput = Omit<RecurringRule, 'id' | 'active' | 'lastHandledDate'> & { id?: string; active?: boolean };

export const saveRecurring: Command<RuleInput, RecurringRule> = (data, env, input) => {
  const type = (['expense', 'income', 'transfer'] as const).includes(input.type) ? input.type : 'expense';
  if (!isAmount(input.amount)) throw new ValidationError('Saisis un montant supérieur à zéro.');
  const accounts = accountsById(data);
  const ids = type === 'transfer' ? [input.accountId, input.toAccountId] : [input.accountId];
  if (ids.some((id) => !id || !accounts.get(id))) throw new ValidationError('Choisis un compte.');
  if (ids.some((id) => accounts.get(id as string)?.archived)) throw new ValidationError('Ce compte est archivé.');
  if (type === 'transfer' && input.accountId === input.toAccountId) throw new ValidationError('Choisis deux comptes différents.');
  if (type !== 'transfer') {
    const c = input.categoryId ? categoriesById(data).get(input.categoryId) : undefined;
    if (!c || c.kind !== type) throw new ValidationError(type === 'expense' ? 'Choisis une catégorie de dépense.' : "Choisis une catégorie d'entrée.");
  }
  const freq = (['monthly', 'weekly', 'yearly'] as const).includes(input.freq) ? input.freq : 'monthly';
  if (freq !== 'weekly' && !inRange(input.day, 1, 31)) throw new ValidationError('Choisis un jour entre 1 et 31.');
  if (freq === 'weekly' && !inRange(input.weekday, 1, 7)) throw new ValidationError('Choisis un jour de la semaine.');
  if (freq === 'yearly' && !inRange(input.month, 1, 12)) throw new ValidationError('Choisis un mois.');
  if (!isValidISODate(input.startDate)) throw new ValidationError('Date invalide.');
  if (input.endDate && (!isValidISODate(input.endDate) || input.endDate < input.startDate)) {
    throw new ValidationError('La date de fin doit suivre la date de début.');
  }
  const existing = input.id ? find(data.recurring, input.id) : undefined;
  const rec = stamp(env, {
    ...(existing || { active: true }),
    type, amount: input.amount, accountId: input.accountId, toAccountId: type === 'transfer' ? input.toAccountId : undefined,
    categoryId: type === 'transfer' ? undefined : input.categoryId, note: String(input.note || '').trim(), freq,
    day: freq === 'weekly' ? undefined : input.day, weekday: freq === 'weekly' ? input.weekday : undefined,
    month: freq === 'yearly' ? input.month : undefined, startDate: input.startDate, endDate: input.endDate || undefined,
    active: input.active ?? (existing ? existing.active : true),
  } as RecurringRule, existing);
  return { puts: [{ store: 'recurring', rec }], deletes: [], result: rec };
};

// Pausing or resuming never re-validates the rule: a rule whose account was archived must stay pausable.
export const setRuleActive: Command<{ id: string; active: boolean }> = (data, env, { id, active }) => {
  const rule = find(data.recurring, id);
  return { puts: [{ store: 'recurring', rec: stamp(env, { ...rule, active: !!active }, rule) }], deletes: [] };
};

export const deleteRecurring: Command<{ id: string }> = (data, _env, { id }) => {
  find(data.recurring, id);
  return { puts: [], deletes: [{ store: 'recurring', id }] };
};

function checkOldest(data: FinanceData, today: string, rule: RecurringRule, date: string) {
  if (dueOccurrences(rule, today)[0] !== date) throw new ValidationError("Traite d'abord l'échéance la plus ancienne.");
  return data;
}

export const confirmOccurrence: Command<{ ruleId: string; date: string; amount: number }, Transaction> = (data, env, { ruleId, date, amount }) => {
  const rule = find(data.recurring, ruleId);
  checkOldest(data, env.today, rule, date);
  const tx = newTransaction(data, env, {
    type: rule.type, amount, date, accountId: rule.accountId, toAccountId: rule.type === 'transfer' ? rule.toAccountId : undefined,
    categoryId: rule.type === 'transfer' ? undefined : rule.categoryId, note: rule.note, recurringId: rule.id,
  });
  return {
    puts: [{ store: 'transactions', rec: tx }, { store: 'recurring', rec: stamp(env, { ...rule, lastHandledDate: date }, rule) }],
    deletes: [],
    result: tx,
  };
};

export const skipOccurrence: Command<{ ruleId: string; date: string }> = (data, env, { ruleId, date }) => {
  const rule = find(data.recurring, ruleId);
  checkOldest(data, env.today, rule, date);
  return { puts: [{ store: 'recurring', rec: stamp(env, { ...rule, lastHandledDate: date }, rule) }], deletes: [] };
};
