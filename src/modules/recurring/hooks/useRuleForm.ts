import { useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { parseAmount } from '@/shared/lib/money';
import { DAY_NAMES, MONTH_NAMES, today as todayFn, weekdayOf } from '@/shared/lib/dates';
import type { Frequency, RecurringRule } from '@/shared/lib/finance';
import { activeAccounts } from '@/modules/accounts/lib/selectors';
import { activeCategories } from '@/modules/categories/lib/selectors';
import { deleteRecurring, saveRecurring, setRuleActive } from '../lib/commands';
import { withFrequencyDefaults } from '../lib/recurring';

export interface RuleFormState {
  type: RecurringRule['type']; amount: string; accountId?: string; toAccountId?: string; categoryId?: string; note: string;
  freq: Frequency; day?: number; weekday?: number; month?: number; startDate: string; endDate: string;
}

export function useRuleForm(rule: RecurringRule | null) {
  const data = useData();
  const today = todayFn();
  const accounts = activeAccounts(data);
  const [form, setForm] = useState<RuleFormState>(() => (rule
    ? withFrequencyDefaults({ ...rule, amount: String(rule.amount), note: rule.note || '', endDate: rule.endDate || '' }, today)
    : {
      type: 'expense', amount: '', accountId: accounts[0]?.id, toAccountId: accounts[1]?.id, categoryId: '', note: '', freq: 'monthly',
      day: Number(today.slice(8, 10)), weekday: weekdayOf(today), month: Number(today.slice(5, 7)), startDate: today, endDate: '',
    }));
  const save = useAction(saveRecurring);
  const active = useAction(setRuleActive);
  const remove = useAction(deleteRecurring);
  return {
    form, error: save.error || active.error || remove.error,
    options: {
      accounts: accounts.map((a) => ({ value: a.id, label: a.name })),
      categories: form.type === 'transfer' ? [] : activeCategories(data, form.type).map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` })),
      days: Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
      weekdays: DAY_NAMES.map((d, i) => ({ value: i + 1, label: d })),
      months: MONTH_NAMES.map((m, i) => ({ value: i + 1, label: m })),
    },
    set: (patch: Partial<RuleFormState>) => setForm((f) => ({ ...f, ...patch })),
    setType: (type: RuleFormState['type']) => setForm((f) => ({ ...f, type, categoryId: '' })),
    save: async () => (await save.run({
      ...form, id: rule?.id, amount: parseAmount(form.amount) as number, day: Number(form.day), weekday: Number(form.weekday), month: Number(form.month),
      endDate: form.endDate || undefined,
    } as Parameters<typeof saveRecurring>[2])).ok,
    toggleActive: async () => (rule ? (await active.run({ id: rule.id, active: !rule.active })).ok : false),
    remove: async () => (rule ? (await remove.run({ id: rule.id })).ok : false),
  };
}
