import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { formatMonthFr, monthDiff, monthOf, MONTH_SHORT, today as todayFn } from '@/shared/lib/dates';
import { balanceSeries, categoryAverage, expenseByCategory, firstTrackedMonth, monthlySeries } from '../lib/stats';

const short = (ym: string) => MONTH_SHORT[Number(ym.slice(5, 7)) - 1];

function trend(amount: number, average: number): string | null {
  if (!average) return null;
  const pct = Math.round(((amount - average) / average) * 100);
  if (pct === 0) return '= moyenne des 3 mois précédents';
  return `${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)} % vs moyenne des 3 mois précédents`;
}

export function useStats() {
  const data = useData();
  const today = todayFn();
  const current = monthOf(today);
  const [ym, setYm] = useState(current);
  const view = useMemo(() => {
    const cats = new Map(data.categories.map((c) => [c.id, c]));
    // Only the months actually tracked (at most 12): earlier months would read as fake zeros.
    const first = firstTrackedMonth(data.accounts, data.transactions) || ym;
    const months = Math.max(1, Math.min(12, monthDiff(first, ym) + 1));
    const pointTitle = (m: string) => (m === current ? "Aujourd'hui" : m > current ? formatMonthFr(m) : `Fin ${formatMonthFr(m)}`);
    const series = monthlySeries(data.transactions, ym, months);
    return {
      months,
      byCategory: expenseByCategory(data.transactions, ym).map((x) => {
        const c = cats.get(x.categoryId);
        return { label: c ? `${c.emoji} ${c.name}` : '—', emoji: c?.emoji, name: c?.name ?? '—', color: c?.color, value: x.amount, share: x.share, note: trend(x.amount, categoryAverage(data.transactions, x.categoryId, ym)) };
      }),
      flows: series.some((m) => m.income || m.expense) ? series.map((m) => ({ label: short(m.ym), title: formatMonthFr(m.ym), a: m.income, b: m.expense })) : null,
      balance: balanceSeries(data.accounts, data.transactions, ym, today, months).map((b) => ({ label: short(b.ym), title: pointTitle(b.ym), value: b.balance })),
    };
  }, [data, ym, today, current]);
  return { ym, setYm, spent: view.byCategory.reduce((t, c) => t + c.value, 0), ...view };
}
