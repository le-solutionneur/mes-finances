import { useMemo } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { formatDateShort, monthOf, today as todayFn } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import { budgetAlerts } from '@/modules/budgets/lib/budgets';
import { debtStatus } from '@/modules/debts/lib/debts';
import { adviceList, beforeInvesting } from '../lib/advice';

export function useAdvice() {
  const data = useData();
  return useMemo(() => adviceList(data, todayFn()), [data]);
}

export function useBeforeInvesting() {
  const data = useData();
  return useMemo(() => beforeInvesting(data, todayFn()), [data]);
}

export interface HomeAlert { key: string; tone: 'warn' | 'danger'; icon: string; text: string; to: string }

// Urgent alerts of the home screen: budgets at 80 % or more, overdue loans.
export function useHomeAlerts(): HomeAlert[] {
  const data = useData();
  return useMemo(() => {
    const today = todayFn();
    const cats = new Map(data.categories.map((c) => [c.id, c]));
    const alerts: HomeAlert[] = [];
    for (const a of budgetAlerts({ budgets: data.budgets, categories: data.categories, transactions: data.transactions, ym: monthOf(today), today })) {
      alerts.push({
        key: `b-${a.categoryId}`, tone: a.level === 'over' ? 'danger' : 'warn', icon: a.level === 'over' ? '⛔' : '⚠️', to: '/plus/budgets',
        text: `${cats.get(a.categoryId)?.name ?? ''} : ${Math.round(a.ratio * 100)} % du budget du mois`,
      });
    }
    for (const d of data.debts) {
      const st = debtStatus(d, data.transactions, today);
      if (!st.overdue || !d.dueDate) continue;
      alerts.push({
        key: `d-${d.id}`, tone: 'warn', icon: '🤝', to: '/plus/prets',
        text: d.direction === 'lent'
          ? `${d.person} devait te rembourser ${formatMoney(st.remaining)} le ${formatDateShort(d.dueDate)}`
          : `Tu devais rembourser ${formatMoney(st.remaining)} à ${d.person} le ${formatDateShort(d.dueDate)}`,
      });
    }
    return alerts;
  }, [data]);
}
