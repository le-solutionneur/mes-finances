// State and rules of the quick-entry sheet (spec §5.2). The sheet component only renders what this returns.
import { useMemo, useState } from 'react';
import { useAction } from '@/shared/hooks/useAction';
import { keypadPress } from '@/shared/lib/money';
import { addDays, today as todayFn } from '@/shared/lib/dates';
import type { FinanceData, Transaction } from '@/shared/lib/finance';
import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { accountType } from '@/modules/accounts/lib/defaults';
import { activeCategories, categoriesById } from '@/modules/categories/lib/selectors';
import { topCategories } from '@/modules/stats/lib/stats';
import { addTransaction, addTransfer, deleteTransaction, updateTransaction, updateTransfer, type TransferInput } from '../lib/commands';
import { entryToInput, newEntryForm, type EntryForm } from '../lib/entry';

export interface EntryOptions { type?: EntryForm['type']; tx?: Transaction }

function formFromTx(tx: Transaction, data: FinanceData): EntryForm {
  const fee = tx.linkedId ? data.transactions.find((t) => t.id === tx.linkedId) : undefined;
  return {
    type: tx.type as EntryForm['type'], amount: String(tx.amount), accountId: tx.accountId, toAccountId: tx.toAccountId,
    categoryId: tx.categoryId, date: tx.date, note: tx.note || '', fee: fee ? String(fee.amount) : '',
  };
}

// A fee expense opens its transfer; adjustments and loan movements are not edited here.
export function resolveEditTarget(data: FinanceData, tx?: Transaction): Transaction | undefined {
  if (tx && tx.type === 'expense' && tx.linkedId) return data.transactions.find((t) => t.id === tx.linkedId && t.type === 'transfer') || tx;
  return tx;
}

export function useEntryForm(data: FinanceData, options: EntryOptions) {
  const today = todayFn();
  const editing = resolveEditTarget(data, options.tx);
  const [form, setForm] = useState<EntryForm>(() => (editing ? formFromTx(editing, data) : newEntryForm(data, options.type ?? 'expense', today)));
  const [showAll, setShowAll] = useState(false);
  const [showNote, setShowNote] = useState(!!form.note);
  const add = useAction(addTransaction);
  const update = useAction(updateTransaction);
  const addT = useAction(addTransfer);
  const updateT = useAction(updateTransfer);
  const remove = useAction(deleteTransaction);
  const error = add.error || update.error || addT.error || updateT.error || remove.error;

  const accounts = useMemo(() => activeAccounts(data).map((a) => ({ value: a.id, label: `${accountType(a).emoji} ${a.name}` })), [data]);
  const categories = useMemo(() => {
    if (form.type === 'transfer') return { list: [], more: false };
    const all = activeCategories(data, form.type);
    if (showAll || all.length <= 8) return { list: all, more: all.length > 8 };
    const ids = topCategories(data.transactions, form.type, categoriesById(data), today, 7);
    for (const c of all) if (ids.length < 7 && !ids.includes(c.id)) ids.push(c.id);
    if (form.categoryId && !ids.includes(form.categoryId)) ids[ids.length - 1] = form.categoryId;
    return { list: ids.map((id) => all.find((c) => c.id === id)!).filter(Boolean), more: true };
  }, [data, form.type, form.categoryId, showAll, today]);

  const yesterday = addDays(today, -1);
  const dateChoice = form.date === today ? 'today' : form.date === yesterday ? 'yesterday' : 'other';

  return {
    editing, form, today, error, accounts, categories, showAll, showNote, dateChoice,
    set: (patch: Partial<EntryForm>) => setForm((f) => ({ ...f, ...patch })),
    setType: (type: EntryForm['type']) => { if (type !== form.type) { setForm({ ...newEntryForm(data, type, form.date), amount: form.amount, note: form.note }); setShowAll(false); } },
    press: (key: string) => setForm((f) => ({ ...f, amount: keypadPress(f.amount, key) })),
    toggleAll: () => setShowAll((v) => !v),
    toggleNote: () => setShowNote((v) => !v),
    pickDate: (choice: 'today' | 'yesterday' | 'other') => setForm((f) => ({
      ...f, date: choice === 'today' ? today : choice === 'yesterday' ? yesterday : dateChoice === 'other' ? f.date : addDays(today, -2),
    })),
    // Returns the created/updated operation, or null when validation failed.
    save: async (): Promise<Transaction | null> => {
      const input = entryToInput(form);
      if (form.type === 'transfer') {
        const r = editing ? await updateT.run({ ...(input as TransferInput), id: editing.id }) : await addT.run(input as TransferInput);
        return r.ok ? r.value.transfer : null;
      }
      const r = editing ? await update.run({ id: editing.id, patch: input as Partial<Transaction> }) : await add.run(input as Partial<Transaction>);
      return r.ok ? r.value : null;
    },
    remove: async () => (editing ? (await remove.run({ id: editing.id })).ok : false),
    undo: (id: string) => remove.run({ id }),
  };
}
