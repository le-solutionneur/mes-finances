import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { formatDateShort, today as todayFn } from '@/shared/lib/dates';
import { formatAmount, keypadPress, parseAmount } from '@/shared/lib/money';
import type { Direction, Goal } from '@/shared/lib/finance';
import { addGoalMove, closeGoal, saveGoal } from '../lib/commands';
import { goalProgress, reservedTotal } from '../lib/goals';

export function useGoals() {
  const data = useData();
  return useMemo(() => {
    const today = todayFn();
    const active = data.goals.filter((g) => !g.archived).map((g) => {
      const p = goalProgress(g, data.goalMoves, today);
      let plan = 'Sans échéance';
      if (p.achieved) plan = 'Objectif atteint 🎉';
      else if (p.overdue && g.deadline) plan = `Échéance dépassée (${formatDateShort(g.deadline)})`;
      else if (g.deadline) plan = `${formatAmount(p.monthlyNeeded || 0)} FCFA par mois jusqu'au ${formatDateShort(g.deadline)}`;
      return { goal: g, progress: p, plan };
    });
    return { active, archived: data.goals.filter((g) => g.archived), reserved: reservedTotal(data.goals, data.goalMoves) };
  }, [data]);
}

export function useGoalForm(goal: Goal | null) {
  const [form, setForm] = useState({ name: goal?.name ?? '', emoji: goal?.emoji ?? '', target: goal ? String(goal.target) : '', deadline: goal?.deadline ?? '' });
  const save = useAction(saveGoal);
  const close = useAction(closeGoal);
  return {
    form, error: save.error || close.error,
    set: (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch })),
    save: async () => (await save.run({ id: goal?.id, ...form, target: parseAmount(form.target) })).ok,
    close: async () => (goal ? (await close.run({ id: goal.id })).ok : false),
  };
}

export function useGoalMove(goalId: string, direction: Direction) {
  const today = todayFn();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const move = useAction(addGoalMove);
  return {
    amount, date, note, today, error: move.error, setDate, setNote,
    press: (k: string) => setAmount((a) => keypadPress(a, k)),
    save: async () => (await move.run({ goalId, direction, amount: Number(amount || 0), date, note })).ok,
  };
}
