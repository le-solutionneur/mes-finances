import { monthOf, monthDiff } from './dates.js';

// Goals are envelopes: money set aside stays on the accounts (spec §5.9).
export function goalSaved(goalId, goalMoves) {
  let saved = 0;
  for (const m of goalMoves) {
    if (m.goalId === goalId) saved += m.direction === 'out' ? -m.amount : m.amount;
  }
  return saved;
}

export function reservedTotal(goals, goalMoves) {
  return goals.filter((g) => !g.archived).reduce((sum, g) => sum + goalSaved(g.id, goalMoves), 0);
}

export function goalProgress(goal, goalMoves, today) {
  const saved = goalSaved(goal.id, goalMoves);
  const remaining = Math.max(0, goal.target - saved);
  const ratio = goal.target > 0 ? Math.min(1, saved / goal.target) : 1;
  const achieved = saved >= goal.target;
  let monthsLeft = null;
  let monthlyNeeded = null;
  let overdue = false;
  if (goal.deadline) {
    const diff = monthDiff(monthOf(today), monthOf(goal.deadline));
    if (diff < 0) {
      monthsLeft = 0;
      monthlyNeeded = remaining;
      overdue = !achieved;
    } else {
      monthsLeft = diff + 1;
      monthlyNeeded = Math.ceil(remaining / monthsLeft);
    }
  }
  if (achieved) monthlyNeeded = goal.deadline ? 0 : null;
  return { saved, remaining, ratio, achieved, monthsLeft, monthlyNeeded, overdue };
}
