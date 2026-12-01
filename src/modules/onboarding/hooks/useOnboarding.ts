// First launch (spec §5.1): welcome → accounts with their current balance → categories → home.
import { useState } from 'react';
import { useAction } from '@/shared/hooks/useAction';
import { isValidISODate, today as todayFn } from '@/shared/lib/dates';
import { parseAmount } from '@/shared/lib/money';
import type { AccountType } from '@/shared/lib/finance';
import { saveAccount } from '@/modules/accounts/lib/commands';
import { ACCOUNT_COLORS } from '@/modules/accounts/lib/defaults';
import { setMeta } from '@/modules/settings/lib/commands';

export interface AccountRow { name: string; type: AccountType; balance: string; startDate: string }

export function useOnboarding(existingAccounts: number) {
  const today = todayFn();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [rows, setRows] = useState<AccountRow[]>([{ name: 'Espèces', type: 'cash', balance: '', startDate: today }]);
  const [error, setError] = useState<string | null>(null);
  const save = useAction(saveAccount);
  const meta = useAction(setMeta);

  async function create(list: AccountRow[]) {
    let order = existingAccounts;
    for (const r of list) {
      const res = await save.run({ name: r.name, type: r.type, initialBalance: parseAmount(r.balance) || 0, startDate: r.startDate, color: ACCOUNT_COLORS[order % ACCOUNT_COLORS.length] });
      if (!res.ok) return false;
      order += 1;
    }
    return true;
  }

  return {
    step, rows, today, error: error || save.error || meta.error,
    goTo: setStep,
    updateRow: (i: number, patch: Partial<AccountRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r))),
    addRow: () => setRows((rs) => [...rs, { name: '', type: 'mobile', balance: '', startDate: today }]),
    removeRow: (i: number) => setRows((rs) => rs.filter((_, j) => j !== i)),
    next: () => {
      const list = rows.filter((r) => r.name.trim() || r.balance);
      if (!list.length) return setError('Ajoute au moins un compte.');
      if (list.some((r) => !r.name.trim())) return setError('Donne un nom à chaque compte.');
      if (list.some((r) => !isValidISODate(r.startDate) || r.startDate > today)) return setError('Vérifie les dates.');
      setError(null);
      setRows(list);
      setStep(2);
    },
    finish: async () => { if (await create(rows)) await meta.run({ onboardingDone: true }); },
    skip: async () => {
      if (!existingAccounts && !(await create([{ name: 'Espèces', type: 'cash', balance: '0', startDate: today }]))) return;
      await meta.run({ onboardingDone: true });
    },
  };
}
