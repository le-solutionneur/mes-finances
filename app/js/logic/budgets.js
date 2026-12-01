import { daysInMonth, monthOf, monthRange } from './dates.js';

// A budget record applies from its month onwards, until a later record replaces it (amount 0 ends it).
export function budgetFor(budgets, categoryId, ym) {
  let best = null;
  for (const b of budgets) {
    if (b.categoryId !== categoryId || b.month > ym) continue;
    if (!best || b.month > best.month) best = b;
  }
  return best ? best.amount : 0;
}

export function monthPace(ym, today) {
  const current = monthOf(today);
  if (ym < current) return 1;
  if (ym > current) return 0;
  return Number(today.slice(8, 10)) / daysInMonth(ym);
}

function levelOf(ratio) {
  if (ratio < 0.8) return 'ok';
  if (ratio <= 1) return 'warn';
  return 'over';
}

export function budgetStatus({ budgets, categories, transactions, ym, today }) {
  const { start, end } = monthRange(ym);
  const spentBy = new Map();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.date < start || tx.date > end) continue;
    spentBy.set(tx.categoryId, (spentBy.get(tx.categoryId) || 0) + tx.amount);
  }
  const pace = monthPace(ym, today);
  const items = [];
  for (const c of categories) {
    if (c.kind !== 'expense' || c.archived) continue;
    const budget = budgetFor(budgets, c.id, ym);
    if (budget <= 0) continue;
    const spent = spentBy.get(c.id) || 0;
    const ratio = spent / budget;
    items.push({ categoryId: c.id, budget, spent, remaining: budget - spent, ratio, level: levelOf(ratio), pace });
  }
  return items.sort((a, b) => b.ratio - a.ratio);
}

export function budgetAlerts(args) {
  return budgetStatus(args).filter((s) => s.level !== 'ok');
}
