import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { today as todayFn } from '@/shared/lib/dates';
import { keypadPress, parseAmount } from '@/shared/lib/money';
import type { Debt } from '@/shared/lib/finance';
import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { accountType } from '@/modules/accounts/lib/defaults';
import { addRepayment, createDebt, deleteDebt, deleteDebtMovement, updateDebt } from '../lib/commands';
import { debtStatus, debtSummary, repaymentDirection } from '../lib/debts';

export function useDebts() {
  const data = useData();
  return useMemo(() => {
    const today = todayFn();
    const rows = data.debts.map((d) => ({ debt: d, status: debtStatus(d, data.transactions, today) }));
    return {
      open: rows.filter((r) => !r.status.closed).sort((a, b) => String(a.debt.dueDate || '9999').localeCompare(String(b.debt.dueDate || '9999'))),
      settled: rows.filter((r) => r.status.closed),
      summary: debtSummary(data.debts, data.transactions),
    };
  }, [data]);
}

export function useAccountChoices() {
  const data = useData();
  return useMemo(() => activeAccounts(data).map((a) => ({ value: a.id, label: `${accountType(a).emoji} ${a.name}` })), [data]);
}

export function useDebtDetail(debt: Debt) {
  const data = useData();
  const remove = useAction(deleteDebt);
  const removeMove = useAction(deleteDebtMovement);
  const view = useMemo(() => {
    const dir = repaymentDirection(debt);
    return {
      status: debtStatus(debt, data.transactions, todayFn()),
      repayments: data.transactions.filter((t) => t.type === 'debt' && t.debtId === debt.id && t.direction === dir).sort((a, b) => b.date.localeCompare(a.date))
        .map((t) => ({ tx: t, account: data.accounts.find((a) => a.id === t.accountId)?.name ?? '' })),
    };
  }, [data, debt]);
  return {
    ...view, error: remove.error || removeMove.error,
    remove: async () => (await remove.run({ id: debt.id })).ok,
    removeRepayment: async (id: string) => (await removeMove.run({ id })).ok,
  };
}

export function useDebtCreate() {
  const accounts = useAccountChoices();
  const today = todayFn();
  const [form, setForm] = useState({ direction: 'lent' as Debt['direction'], person: '', amount: '', date: today, dueDate: '', note: '', accountId: accounts[0]?.value, affectsAccounts: true });
  const create = useAction(createDebt);
  return {
    form, accounts, today, error: create.error,
    set: (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch })),
    save: async () => (await create.run({ ...form, amount: parseAmount(form.amount) })).ok,
  };
}

export function useDebtEdit(debt: Debt) {
  const [form, setForm] = useState({ person: debt.person, amount: String(debt.amount), dueDate: debt.dueDate || '', note: debt.note || '' });
  const update = useAction(updateDebt);
  return {
    form, error: update.error,
    set: (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch })),
    save: async () => (await update.run({ id: debt.id, ...form, amount: parseAmount(form.amount) })).ok,
  };
}

export function useRepayment(debt: Debt, remaining: number) {
  const data = useData();
  const accounts = useAccountChoices();
  const today = todayFn();
  const own = debt.accountId && data.accounts.find((a) => a.id === debt.accountId && !a.archived);
  const [amount, setAmount] = useState(String(remaining));
  const [accountId, setAccountId] = useState<string | undefined>(own ? debt.accountId : accounts[0]?.value);
  const [date, setDate] = useState(today);
  const repay = useAction(addRepayment);
  return {
    amount, accountId, date, accounts, today, error: repay.error, setAccountId, setDate,
    press: (k: string) => setAmount((a) => keypadPress(a, k)),
    save: async () => (await repay.run({ debtId: debt.id, amount: Number(amount || 0), date, accountId })).ok,
  };
}
