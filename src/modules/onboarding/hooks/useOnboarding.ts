// First launch (spec §5.1): welcome → accounts with their current balance → categories → home.
import { useState } from 'react';
import { useAction } from '@/shared/hooks/useAction';
import { useSubmit } from '@/shared/hooks/useSubmit';
import { isValidISODate, today as todayFn } from '@/shared/lib/dates';
import { completeOnboarding, type AccountRow } from '../lib/commands';

export type { AccountRow };

export function useOnboarding() {
  const today = todayFn();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [rows, setRows] = useState<AccountRow[]>([{ name: 'Espèces', type: 'cash', balance: '', startDate: today }]);
  const [error, setError] = useState<string | null>(null);
  const complete = useAction(completeOnboarding);
  // One atomic command, guarded: a double tap can never create the accounts twice.
  const finish = useSubmit(async () => (await complete.run({ rows })).ok);
  const skip = useSubmit(async () => (await complete.run({ rows: [] })).ok);

  return {
    step, rows, today, error: error || complete.error, finish, skip,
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
  };
}
