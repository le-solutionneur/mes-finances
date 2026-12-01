import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { monthOf, monthRange, today as todayFn } from '@/shared/lib/dates';
import type { FinanceData, Transaction } from '@/shared/lib/finance';
import { periodTotals } from '@/modules/accounts/lib/balances';
import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { activeCategories } from '@/modules/categories/lib/selectors';
import { filterTransactions, foldFees, groupByDay, type TxFilters } from '../lib/filters';

export interface RowView { tx: Transaction; emoji: string; title: string; sub: string; amount: number; colored: boolean }

// How one operation reads in a list (title, subtitle, signed amount).
export function describeOperation(data: FinanceData, tx: Transaction, fee?: Transaction): RowView {
  const acc = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '?';
  const cat = tx.categoryId ? data.categories.find((c) => c.id === tx.categoryId) : undefined;
  let view: RowView = { tx, emoji: cat?.emoji ?? '•', title: cat?.name ?? '', sub: acc(tx.accountId), amount: tx.type === 'expense' ? -tx.amount : tx.amount, colored: true };
  if (tx.type === 'transfer') view = { ...view, emoji: '⇄', title: 'Transfert', sub: `${acc(tx.accountId)} → ${acc(tx.toAccountId)}${fee ? ` · frais ${fee.amount}` : ''}`, colored: false };
  else if (tx.type === 'adjustment') view = { ...view, emoji: '⚖️', title: 'Correction de solde', amount: tx.direction === 'in' ? tx.amount : -tx.amount };
  else if (tx.type === 'debt') view = { ...view, emoji: '🤝', title: tx.note || 'Prêt / emprunt', amount: tx.direction === 'in' ? tx.amount : -tx.amount };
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
  return { filters, setFilters: (patch: Partial<TxFilters>) => setFilters((f) => ({ ...f, ...patch })), options, ...view };
}
