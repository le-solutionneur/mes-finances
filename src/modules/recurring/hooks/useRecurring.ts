import { useMemo } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { today as todayFn } from '@/shared/lib/dates';
import type { FinanceData, RecurringRule } from '@/shared/lib/finance';
import { accountsById } from '@/modules/accounts/lib/selectors';
import { describeRule, nextOccurrence, pendingList } from '../lib/recurring';

export function ruleLabel(data: FinanceData, rule: RecurringRule): string {
  if (rule.note) return rule.note;
  if (rule.type === 'transfer') return 'Transfert';
  return data.categories.find((c) => c.id === rule.categoryId)?.name ?? 'Opération';
}

export function usePendingRecurring() {
  const data = useData();
  return useMemo(() => {
    const rules = new Map(data.recurring.map((r) => [r.id, r]));
    return pendingList(data.recurring, todayFn()).map((p) => {
      const rule = rules.get(p.ruleId) as RecurringRule;
      return { ...p, rule, label: ruleLabel(data, rule), signed: rule.type === 'expense' ? -rule.amount : rule.amount };
    });
  }, [data]);
}

export function useRecurringList() {
  const data = useData();
  return useMemo(() => {
    const today = todayFn();
    const accounts = accountsById(data);
    return data.recurring
      .map((r) => ({ rule: r, next: nextOccurrence(r, today) }))
      .sort((a, b) => Number(b.rule.active) - Number(a.rule.active) || String(a.next || '9999').localeCompare(String(b.next || '9999')))
      .map(({ rule, next }) => ({
        rule, next, label: ruleLabel(data, rule), description: describeRule(rule), account: accounts.get(rule.accountId)?.name ?? '?',
        emoji: rule.type === 'transfer' ? '⇄' : data.categories.find((c) => c.id === rule.categoryId)?.emoji ?? '🔁',
      }));
  }, [data]);
}
