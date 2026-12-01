import { ValidationError, type Direction, type Goal, type GoalMove } from '@/shared/lib/finance';
import { find, stamp, type Command } from '@/shared/lib/change';
import { isValidISODate } from '@/shared/lib/dates';
import { MAX_AMOUNT } from '@/shared/lib/money';
import { goalSaved } from './goals';

const isAmount = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_AMOUNT;

export const saveGoal: Command<{ id?: string; name: string; emoji?: string; target: number | null; deadline?: string }, Goal> = (data, env, input) => {
  const name = String(input.name || '').trim();
  if (!name) throw new ValidationError("Donne un nom à l'objectif.");
  if (!isAmount(input.target)) throw new ValidationError('Saisis un montant supérieur à zéro.');
  if (input.deadline && !isValidISODate(input.deadline)) throw new ValidationError('Date invalide.');
  const existing = input.id ? find(data.goals, input.id) : undefined;
  const rec = stamp(env, {
    ...(existing || { archived: false }), name, emoji: String(input.emoji || '').trim() || '🎯', target: input.target as number,
    deadline: input.deadline || undefined,
  } as Goal, existing);
  return { puts: [{ store: 'goals', rec }], deletes: [], result: rec };
};

export const addGoalMove: Command<{ goalId: string; direction: Direction; amount: number; date: string; note?: string }, GoalMove> = (data, env, input) => {
  find(data.goals, input.goalId);
  if (!isAmount(input.amount)) throw new ValidationError('Saisis un montant supérieur à zéro.');
  if (!isValidISODate(input.date)) throw new ValidationError('Date invalide.');
  if (input.date > env.today) throw new ValidationError('La date ne peut pas être dans le futur.');
  if (input.direction === 'out' && input.amount > goalSaved(input.goalId, data.goalMoves)) {
    throw new ValidationError('Tu ne peux pas retirer plus que le montant mis de côté.');
  }
  const rec = stamp(env, {
    goalId: input.goalId, direction: input.direction === 'out' ? 'out' : 'in', amount: input.amount, date: input.date,
    note: String(input.note || '').trim(),
  } as GoalMove);
  return { puts: [{ store: 'goalMoves', rec }], deletes: [], result: rec };
};

export const closeGoal: Command<{ id: string }> = (data, env, { id }) => {
  const goal = find(data.goals, id);
  return { puts: [{ store: 'goals', rec: stamp(env, { ...goal, archived: true, closedAt: env.now }, goal) }], deletes: [] };
};
