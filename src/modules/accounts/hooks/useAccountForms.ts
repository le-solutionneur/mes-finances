import { useState } from 'react';
import { useAction } from '@/shared/hooks/useAction';
import { useData } from '@/shared/hooks/useFinance';
import { formatAmount } from '@/shared/lib/money';
import { today as todayFn } from '@/shared/lib/dates';
import type { Account } from '@/shared/lib/finance';
import { adjustBalance, archiveAccount, reorderAccount, saveAccount, unarchiveAccount } from '../lib/commands';
import { ACCOUNT_COLORS } from '../lib/defaults';

const toInt = (v: string) => (v === '' || v === '-' ? 0 : Number(v));

export function useAccountForm(account: Account | null) {
  const data = useData();
  const today = todayFn();
  const [form, setForm] = useState(() => (account
    ? { name: account.name, type: account.type, balance: String(account.initialBalance), startDate: account.startDate, color: account.color || ACCOUNT_COLORS[0] }
    : { name: '', type: 'mobile' as Account['type'], balance: '', startDate: today, color: ACCOUNT_COLORS[data.accounts.length % ACCOUNT_COLORS.length] }));
  const save = useAction(saveAccount);
  const archive = useAction(archiveAccount);
  const reorder = useAction(reorderAccount);
  return {
    form, today, error: save.error || archive.error || reorder.error,
    set: (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch })),
    save: async () => (await save.run({ id: account?.id, name: form.name, type: form.type, initialBalance: toInt(form.balance), startDate: form.startDate, color: form.color })).ok,
    archive: async () => (account ? (await archive.run({ id: account.id })).ok : false),
    move: (delta: number) => account && reorder.run({ id: account.id, delta }),
  };
}

export function useAdjustForm(accountId: string, current: number) {
  const [real, setReal] = useState('');
  const adjust = useAction(adjustBalance);
  const typed = real !== '' && real !== '-';
  const gap = typed ? Number(real) - current : null;
  return {
    real, setReal, error: adjust.error,
    gapText: gap === null ? 'Saisis le solde que tu constates réellement.'
      : gap === 0 ? 'Aucun écart : rien à corriger.'
        : `Écart : ${gap > 0 ? '+' : '-'}${formatAmount(Math.abs(gap))} FCFA, enregistré comme « Correction de solde ».`,
    submit: async () => {
      if (!typed) { adjust.setError('Saisis le solde réel.'); return null; }
      const r = await adjust.run({ accountId, realBalance: Number(real), date: todayFn() });
      return r.ok ? { changed: r.value !== null } : null;
    },
  };
}

export function useUnarchiveAccount() {
  const a = useAction(unarchiveAccount);
  return (id: string) => a.run({ id });
}
