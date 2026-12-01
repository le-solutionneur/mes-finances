import { useMemo } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { daysBetween, monthOf, monthRange, today as todayFn } from '@/shared/lib/dates';
import { periodTotals } from '@/modules/accounts/lib/balances';
import { lastEntryDate } from '@/modules/stats/lib/stats';

export function useMonthTotals(ym = monthOf(todayFn())) {
  const data = useData();
  return useMemo(() => {
    const { start, end } = monthRange(ym);
    return { ym, ...periodTotals(data.transactions, start, end) };
  }, [data, ym]);
}

export function useLastEntryText() {
  const data = useData();
  const last = lastEntryDate(data.transactions);
  if (!last) return { text: 'Aucune saisie pour le moment.', empty: true };
  const days = daysBetween(last, todayFn());
  const text = days <= 0 ? "Dernière saisie : aujourd'hui" : days === 1 ? 'Dernière saisie : hier' : `Dernière saisie : il y a ${days} jours`;
  return { text, empty: false };
}
