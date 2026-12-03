import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { monthOf, monthRange, today as todayFn } from '@/shared/lib/dates';
import type { FinanceData, Transaction } from '@/shared/lib/finance';
import { periodTotals } from '@/modules/accounts/lib/balances';
import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { activeCategories } from '@/modules/categories/lib/selectors';
import { filterTransactions, foldFees, groupByDay, type TxFilters } from '../lib/filters';
import { deleteTransaction, restoreTransactions, withLinked } from '../lib/commands';

export interface RowView { tx: Transaction; emoji: string; title: string; sub: string; amount: number; colored: boolean; color?: string; swipable: boolean }

// How one operation reads in a list (title, subtitle, signed amount).
export function describeOperation(data: FinanceData, tx: Transaction, fee?: Transaction): RowView {
  const acc = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '?';
  const cat = tx.categoryId ? data.categories.find((c) => c.id === tx.categoryId) : undefined;
  let view: RowView = { tx, emoji: cat?.emoji ?? '•', title: cat?.name ?? '', sub: acc(tx.accountId), amount: tx.type === 'expense' ? -tx.amount : tx.amount, colored: true, color: cat?.color, swipable: true };
  if (tx.type === 'transfer') view = { ...view, emoji: '⇄', title: 'Transfert', sub: `${acc(tx.accountId)} → ${acc(tx.toAccountId)}${fee ? ` · frais ${fee.amount}` : ''}`, colored: false };
  else if (tx.type === 'adjustment') view = { ...view, emoji: '⚖️', title: 'Correction de solde', amount: tx.direction === 'in' ? tx.amount : -tx.amount };
  // Loan movements are handled in « Prêts & emprunts », not deleted from the list.
  else if (tx.type === 'debt') view = { ...view, emoji: '🤝', title: tx.note || 'Prêt / emprunt', amount: tx.direction === 'in' ? tx.amount : -tx.amount, swipable: false };
  if (tx.note && tx.type !== 'debt') view.sub += ` · ${tx.note}`;
  return view;
}

const TYPE_OPTIONS = [
  { value: '', label: 'Tous types' }, { value: 'expense', label: 'Dépenses' }, { value: 'income', label: 'Entrées' },
  { value: 'transfer', label: 'Transferts' }, { value: 'adjustment', label: 'Corrections' }, { value: 'debt', label: 'Prêts/emprunts' },
];

export function useOperations() {
  const data = useData();
  const [filters, setFilters] = useState<TxFilters>({ ym: monthOf(todayFn()), accountId: '', categoryId: '', type: '', query: '' });
  const del = useAction(deleteTransaction);
  const restore = useAction(restoreTransactions);
  const view = useMemo(() => {
    const list = filterTransactions(data.transactions, filters);
    const { start, end } = monthRange(filters.ym);
    return {
      totals: periodTotals(list, start, end),
      days: groupByDay(list).map((g) => ({ ...g, rows: foldFees(g.items).map((r) => describeOperation(data, r.tx, r.fee)) })),
      filtered: !!(filters.accountId || filters.categoryId || filters.type || filters.query),
    };
  }, [data, filters]);
  const options = useMemo(() => ({
    accounts: [{ value: '', label: 'Tous les comptes' }, ...activeAccounts(data).map((a) => ({ value: a.id, label: a.name }))],
    categories: [{ value: '', label: 'Toutes catégories' }, ...[...activeCategories(data, 'expense'), ...activeCategories(data, 'income')].map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` }))],
    types: TYPE_OPTIONS,
  }), [data]);
  // Deletes an operation (and its fee) and gives back how to undo it, or null when it failed.
  const remove = async (tx: Transaction) => {
    const txs = withLinked(data, tx.id);
    return (await del.run({ id: tx.id })).ok ? () => { restore.run({ txs }); } : null;
  };
  return {
    filters, options, remove, error: del.error || restore.error, ...view,
    setFilters: (patch: Partial<TxFilters>) => setFilters((f) => ({ ...f, ...patch })),
    clearFilters: () => setFilters((f) => ({ ...f, accountId: '', categoryId: '', type: '', query: '' })),
  };
}
