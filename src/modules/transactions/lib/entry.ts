import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { parseAmount } from '@/shared/lib/money';
import type { FinanceData, TxType } from '@/shared/lib/finance';

export interface EntryForm {
  type: 'expense' | 'income' | 'transfer'; amount: string; accountId?: string; toAccountId?: string; categoryId?: string;
  date: string; note: string; fee: string;
}

type State = Pick<FinanceData, 'accounts' | 'transactions'>;
const newest = (a: { createdAt?: string }, b: { createdAt?: string }) => String(b.createdAt).localeCompare(String(a.createdAt));

export function defaultAccountId(state: State, type: TxType): string | undefined {
  const active = activeAccounts(state);
  // Transfer fees are written by the app, not chosen by the user: they must not steer the default.
  const last = state.transactions.filter((t) => t.type === type && !t.linkedId).sort(newest)[0];
  if (last && active.some((a) => a.id === last.accountId)) return last.accountId;
  return active[0]?.id;
}

export function defaultTransferAccounts(state: State): { from?: string; to?: string } {
  const active = activeAccounts(state);
  const ids = new Set(active.map((a) => a.id));
  const last = state.transactions.filter((t) => t.type === 'transfer').sort(newest)[0];
  if (last && ids.has(last.accountId) && ids.has(last.toAccountId as string)) return { from: last.accountId, to: last.toAccountId };
  return { from: active[0]?.id, to: active[1]?.id };
}

export function entryToInput(form: EntryForm) {
  const note = String(form.note || '').trim();
  const amount = parseAmount(form.amount);
  if (form.type === 'transfer') {
    return { fromId: form.accountId, toId: form.toAccountId, amount, fee: parseAmount(form.fee) || 0, date: form.date, note };
  }
  return { type: form.type, amount, accountId: form.accountId, categoryId: form.categoryId, date: form.date, note };
}

export function newEntryForm(state: State, type: EntryForm['type'], date: string): EntryForm {
  const form: EntryForm = { type, amount: '', date, note: '', fee: '' };
  if (type === 'transfer') {
    const { from, to } = defaultTransferAccounts(state);
    form.accountId = from;
    form.toAccountId = to;
  } else {
    form.accountId = defaultAccountId(state, type);
  }
  return form;
}
