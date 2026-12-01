// On-device advisor (docs/2026-12-01-conseiller-design.md): budget, savings and debts only — never investment products.
import { addDays, addMonths, daysBetween, daysInMonth, formatDateShort, monthOf, monthRange, MONTH_NAMES } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import type { FinanceData } from '@/shared/lib/finance';
import { periodTotals, totalBalance } from '@/modules/accounts/lib/balances';
import { budgetStatus } from '@/modules/budgets/lib/budgets';
import { goalProgress, reservedTotal } from '@/modules/goals/lib/goals';
import { debtStatus } from '@/modules/debts/lib/debts';
import { firstTrackedDate, lastEntryDate } from '@/modules/stats/lib/stats';

export type AdviceLevel = 'warn' | 'info' | 'good';
export interface Advice { id: string; level: AdviceLevel; emoji: string; text: string; href?: string }

const LEVEL_ORDER: Record<AdviceLevel, number> = { warn: 0, info: 1, good: 2 };
const round1000 = (n: number) => Math.round(n / 1000) * 1000;
const oneDecimal = (n: number) => n.toFixed(1).replace('.', ',').replace(/,0$/, '');

// A month only counts when it was followed from its 1st day: a partial first month is not a full month.
export function firstFullMonth(state: FinanceData): string | null {
  const firstDate = firstTrackedDate(state.accounts, state.transactions);
  if (!firstDate) return null;
  return firstDate.endsWith('-01') ? monthOf(firstDate) : addMonths(monthOf(firstDate), 1);
}

// Averages over up to 3 complete months before the current one, counting only tracked months.
export function monthlyAverages(state: FinanceData, today: string) {
  const current = monthOf(today);
  const first = firstFullMonth(state);
  const months: string[] = [];
  for (let i = 1; i <= 3 && first; i++) {
    const ym = addMonths(current, -i);
    if (ym >= first) months.push(ym);
  }
  if (!months.length) return { expense: null as number | null, income: null as number | null, months };
  let expense = 0;
  let income = 0;
  for (const ym of months) {
    const { start, end } = monthRange(ym);
    const t = periodTotals(state.transactions, start, end);
    expense += t.expense;
    income += t.income;
  }
  return { expense: Math.round(expense / months.length), income: Math.round(income / months.length), months };
}

function categoryAverageTracked(state: FinanceData, categoryId: string, months: string[]): number {
  let sum = 0;
  for (const ym of months) {
    const { start, end } = monthRange(ym);
    for (const t of state.transactions) if (t.type === 'expense' && t.categoryId === categoryId && t.date >= start && t.date <= end) sum += t.amount;
  }
  return months.length ? sum / months.length : 0;
}

export function adviceList(state: FinanceData, today: string): Advice[] {
  const out: Advice[] = [];
  const ym = monthOf(today);
  const day = Number(today.slice(8, 10));
  const dim = daysInMonth(ym);
  const pace = day / dim;
  const { start, end } = monthRange(ym);
  const month = periodTotals(state.transactions, start, end);
  const avg = monthlyAverages(state, today);
  const categories = new Map(state.categories.map((c) => [c.id, c]));

  // 1. End-of-month projection.
  if (day >= 5 && month.expense > 0) {
    const projected = round1000((month.expense / day) * dim);
    const incomeRef = Math.max(month.income, avg.income || 0);
    if (incomeRef > 0 && projected > incomeRef) {
      out.push({ id: 'projection', level: 'warn', emoji: '📉', text: `À ce rythme, tu dépenseras environ ${formatMoney(projected)} ce mois-ci, plus que tes entrées habituelles (${formatMoney(incomeRef)}).` });
    }
  }

  // 2. Categories drifting above their usual level at this point of the month — from day 8 only:
  // earlier, one monthly purchase (groceries, rent) would always look like a drift.
  if (avg.months.length && day >= 8) {
    const spentBy = new Map<string, number>();
    for (const t of state.transactions) if (t.type === 'expense' && t.date >= start && t.date <= end && t.categoryId) spentBy.set(t.categoryId, (spentBy.get(t.categoryId) || 0) + t.amount);
    const drifts = [...spentBy.entries()]
      .map(([id, spent]) => ({ id, spent, expected: categoryAverageTracked(state, id, avg.months) * pace }))
      .filter((d) => d.expected > 0 && d.spent > d.expected * 1.3 && d.spent - d.expected >= 5000 && !categories.get(d.id)?.archived)
      .sort((a, b) => (b.spent - b.expected) - (a.spent - a.expected))
      .slice(0, 2);
    for (const d of drifts) {
      out.push({ id: `drift-${d.id}`, level: 'warn', emoji: '📈', href: '/stats', text: `${categories.get(d.id)?.name ?? ''} : ${formatMoney(d.spent)} déjà, contre ${formatMoney(round1000(d.expected))} d'habitude à cette date.` });
    }
  }

  // 3. Budgets used too fast (below the 80 % alert already shown on the home screen), from day 8.
  for (const b of budgetStatus({ budgets: state.budgets, categories: state.categories, transactions: state.transactions, ym, today })) {
    if (day >= 8 && b.ratio >= 0.5 && b.ratio < 0.8 && b.ratio > b.pace + 0.15) {
      out.push({ id: `budget-${b.categoryId}`, level: 'info', emoji: '🎯', href: '/plus/budgets', text: `${categories.get(b.categoryId)?.name ?? ''} : ${Math.round(b.ratio * 100)} % du budget dépensé alors que ${Math.round(b.pace * 100)} % du mois est écoulé.` });
    }
  }

  // 4. Result of the previous month (first 10 days only).
  const prev = addMonths(ym, -1);
  const first = firstFullMonth(state);
  if (day <= 10 && first && prev >= first) {
    const r = monthRange(prev);
    const p = periodTotals(state.transactions, r.start, r.end);
    const name = MONTH_NAMES[Number(prev.slice(5, 7)) - 1];
    if (p.income > 0) {
      const rate = p.net / p.income;
      if (rate >= 0.1) out.push({ id: 'last-month', level: 'good', emoji: '👏', text: `Bravo, tu as gardé ${Math.round(rate * 100)} % de tes entrées en ${name}.` });
      else if (rate < 0) out.push({ id: 'last-month', level: 'warn', emoji: '⚠️', text: `En ${name}, tu as dépensé ${formatMoney(-p.net)} de plus que tes entrées.` });
    }
  }

  // 5. Savings goals.
  for (const g of state.goals.filter((x) => !x.archived && x.deadline)) {
    const p = goalProgress(g, state.goalMoves, today);
    if (p.achieved) continue;
    if (p.overdue) {
      out.push({ id: `goal-${g.id}`, level: 'warn', emoji: g.emoji || '🎯', href: '/plus/objectifs', text: `${g.name} : échéance dépassée, il reste ${formatMoney(p.remaining)} à mettre de côté.` });
      continue;
    }
    const thisMonth = state.goalMoves.filter((m) => m.goalId === g.id && m.date >= start && m.date <= end)
      .reduce((s, m) => s + (m.direction === 'out' ? -m.amount : m.amount), 0);
    const left = (p.monthlyNeeded || 0) - thisMonth;
    if (left > 0) out.push({ id: `goal-${g.id}`, level: 'info', emoji: g.emoji || '🎯', href: '/plus/objectifs', text: `${g.name} : il reste ${formatMoney(left)} à mettre de côté ce mois-ci pour tenir l'échéance.` });
  }

  // 6. Loans.
  for (const d of state.debts) {
    const st = debtStatus(d, state.transactions, today);
    if (st.closed || !d.dueDate) continue;
    if (d.direction === 'lent' && st.overdue) {
      out.push({ id: `debt-${d.id}`, level: 'warn', emoji: '🤝', href: '/plus/prets', text: `${d.person} te doit ${formatMoney(st.remaining)} depuis le ${formatDateShort(d.dueDate)} : pense à le relancer.` });
    } else if (d.direction === 'borrowed' && st.overdue) {
      out.push({ id: `debt-${d.id}`, level: 'warn', emoji: '🤝', href: '/plus/prets', text: `Tu devais rembourser ${formatMoney(st.remaining)} à ${d.person} le ${formatDateShort(d.dueDate)}.` });
    } else if (d.direction === 'borrowed' && d.dueDate <= addDays(today, 7)) {
      out.push({ id: `debt-${d.id}`, level: 'info', emoji: '🤝', href: '/plus/prets', text: `Remboursement de ${formatMoney(st.remaining)} à ${d.person} prévu le ${formatDateShort(d.dueDate)}.` });
    }
  }

  // 7. Safety cushion.
  if (avg.expense && avg.expense > 0) {
    const available = totalBalance(state.accounts, state.transactions) - reservedTotal(state.goals, state.goalMoves);
    const months = available / avg.expense;
    if (months < 1) out.push({ id: 'cushion', level: 'warn', emoji: '🛟', text: `Ton disponible couvre moins d'un mois de dépenses (${oneDecimal(Math.max(0, months))}) ; un repère courant est 3 mois.` });
    else if (months < 3) out.push({ id: 'cushion', level: 'info', emoji: '🛟', text: `Ton disponible couvre ${oneDecimal(months)} mois de dépenses ; un repère courant est 3 mois.` });
    else out.push({ id: 'cushion', level: 'good', emoji: '🛟', text: `Ton disponible couvre ${oneDecimal(months)} mois de dépenses : ton matelas de sécurité est en place.` });
  }

  // 8. Transfer fees.
  const feeIds = new Set(state.categories.filter((c) => c.system === 'fees').map((c) => c.id));
  const fees = state.transactions.filter((t) => t.type === 'expense' && t.categoryId && feeIds.has(t.categoryId) && t.date >= start && t.date <= end).reduce((s, t) => s + t.amount, 0);
  if (fees >= 2000) out.push({ id: 'fees', level: 'info', emoji: '🏦', text: `${formatMoney(fees)} de frais ce mois-ci : regrouper tes retraits peut les réduire.` });

  // 9. Forgotten entries.
  const last = lastEntryDate(state.transactions);
  if (last) {
    const n = daysBetween(last, today);
    if (n >= 2) out.push({ id: 'no-entry', level: 'info', emoji: '✍️', text: `Rien noté depuis ${n} jours : des dépenses à ajouter ?` });
  }

  return out.map((a, i) => ({ a, i })).sort((x, y) => LEVEL_ORDER[x.a.level] - LEVEL_ORDER[y.a.level] || x.i - y.i).map((x) => x.a);
}

// « Avant de placer »: general markers only, never a product, an allocation or an amount to invest.
export function beforeInvesting(state: FinanceData, today: string) {
  const { expense } = monthlyAverages(state, today);
  const available = totalBalance(state.accounts, state.transactions) - reservedTotal(state.goals, state.goalMoves);
  const iOwe = state.debts.filter((d) => d.direction === 'borrowed').some((d) => !debtStatus(d, state.transactions, today).closed);
  const lateLoans = state.debts.some((d) => d.direction === 'lent' && debtStatus(d, state.transactions, today).overdue);
  const cushion = expense ? expense * 3 : null;
  return {
    monthlyExpense: expense,
    available,
    surplus: cushion === null ? null : available - cushion,
    checks: [
      { label: 'Matelas de 3 mois de dépenses', ok: cushion !== null && available >= cushion },
      { label: 'Aucun emprunt en cours', ok: !iOwe },
      { label: 'Aucun prêt accordé en retard', ok: !lateLoans },
    ],
  };
}
