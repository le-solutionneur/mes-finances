import { describe, expect, it } from 'vitest';
import { adviceList, beforeInvesting } from './advice';
import { formatMoney } from '@/shared/lib/money';
import type { FinanceData, Transaction } from '@/shared/lib/finance';

let n = 0;
const tx = (fields: Partial<Transaction>): Transaction => ({
  id: `t${++n}`, accountId: 'A', note: '', createdAt: `${fields.date}T10:00:00.000Z`, ...fields,
} as Transaction);
const exp = (amount: number, date: string, categoryId = 'food') => tx({ type: 'expense', amount, date, categoryId });
const inc = (amount: number, date: string) => tx({ type: 'income', amount, date, categoryId: 'salary' });

// Sept → Nov: salary 400 000 and food 30 000 each month.
function history(extra: Transaction[] = [], over: Partial<FinanceData> = {}): FinanceData {
  const base: Transaction[] = [];
  for (const m of ['09', '10', '11']) base.push(inc(400000, `2026-${m}-28`), exp(30000, `2026-${m}-10`));
  return {
    accounts: [{ id: 'A', name: 'Espèces', type: 'cash', initialBalance: 100000, startDate: '2026-09-01' }],
    categories: [
      { id: 'food', name: 'Alimentation', kind: 'expense', emoji: '🛒' },
      { id: 'fees', name: 'Frais', kind: 'expense', emoji: '🏦', system: 'fees' },
      { id: 'salary', name: 'Salaire', kind: 'income', emoji: '💼' },
    ],
    transactions: [...base, ...extra], budgets: [], recurring: [], goals: [], goalMoves: [], debts: [], meta: {},
    ...over,
  };
}
const ids = (list: { id: string }[]) => list.map((a) => a.id);

describe('advisor', () => {
  it('projects the month end when spending outruns usual income (from day 5)', () => {
    const list = adviceList(history([exp(250000, '2026-12-14')]), '2026-12-15');
    expect(list.find((a) => a.id === 'projection')?.text)
      .toBe(`À ce rythme, tu dépenseras environ ${formatMoney(517000)} ce mois-ci, plus que tes entrées habituelles (${formatMoney(400000)}).`);
    expect(ids(adviceList(history([exp(250000, '2026-12-03')]), '2026-12-04'))).not.toContain('projection');
  });

  it('flags a category above its usual level at this date', () => {
    const list = adviceList(history([exp(250000, '2026-12-14')]), '2026-12-15');
    expect(list.find((a) => a.id === 'drift-food')?.text)
      .toBe(`Alimentation : ${formatMoney(250000)} déjà, contre ${formatMoney(15000)} d'habitude à cette date.`);
    expect(ids(adviceList(history([exp(18000, '2026-12-14')]), '2026-12-15'))).not.toContain('drift-food');
  });

  it('does not compare categories during the first week (monthly purchases would look like drifts)', () => {
    expect(ids(adviceList(history([exp(60000, '2026-12-01')]), '2026-12-01'))).not.toContain('drift-food');
    expect(ids(adviceList(history([exp(60000, '2026-12-01')]), '2026-12-07'))).not.toContain('drift-food');
    expect(ids(adviceList(history([exp(60000, '2026-12-01')]), '2026-12-08'))).toContain('drift-food');
  });

  it('warns when a budget is used faster than the month goes by', () => {
    const data = history([exp(60000, '2026-12-09')], { budgets: [{ id: 'b', categoryId: 'food', month: '2026-12', amount: 100000 }] });
    expect(adviceList(data, '2026-12-10').find((a) => a.id === 'budget-food')?.text)
      .toBe('Alimentation : 60 % du budget dépensé alors que 32 % du mois est écoulé.');
  });

  it('does not judge the budget pace during the first week', () => {
    const data = history([exp(60000, '2026-12-01')], { budgets: [{ id: 'b', categoryId: 'food', month: '2026-12', amount: 100000 }] });
    expect(ids(adviceList(data, '2026-12-03'))).not.toContain('budget-food');
  });

  it('sums up the previous month during the first 10 days', () => {
    expect(adviceList(history(), '2026-12-05').find((a) => a.id === 'last-month')?.text).toBe('Bravo, tu as gardé 93 % de tes entrées en novembre.');
    expect(ids(adviceList(history(), '2026-12-15'))).not.toContain('last-month');
    const overspent = history([exp(500000, '2026-11-20')]);
    expect(adviceList(overspent, '2026-12-05').find((a) => a.id === 'last-month')?.text).toBe(`En novembre, tu as dépensé ${formatMoney(130000)} de plus que tes entrées.`);
  });

  it('says what is left to set aside this month for a goal', () => {
    const goal = { id: 'g', name: 'Fête', emoji: '🎉', target: 120000, deadline: '2027-03-31', archived: false };
    expect(adviceList(history([], { goals: [goal] }), '2026-12-15').find((a) => a.id === 'goal-g')?.text)
      .toBe(`Fête : il reste ${formatMoney(30000)} à mettre de côté ce mois-ci pour tenir l'échéance.`);
    const done = history([], { goals: [goal], goalMoves: [{ id: 'm', goalId: 'g', amount: 30000, direction: 'in', date: '2026-12-02' }] });
    expect(ids(adviceList(done, '2026-12-15'))).not.toContain('goal-g');
    expect(ids(adviceList(history([], { goals: [{ ...goal, archived: true }] }), '2026-12-15'))).not.toContain('goal-g');
  });

  it('reminds overdue loans and upcoming repayments', () => {
    const debts = [
      { id: 'd1', direction: 'lent' as const, person: 'Paul', amount: 50000, date: '2026-11-01', dueDate: '2026-11-30', affectsAccounts: false },
      { id: 'd2', direction: 'borrowed' as const, person: 'Awa', amount: 20000, date: '2026-11-01', dueDate: '2026-12-20', affectsAccounts: false },
    ];
    const list = adviceList(history([], { debts }), '2026-12-15');
    expect(list.find((a) => a.id === 'debt-d1')).toMatchObject({ level: 'warn', text: `Paul te doit ${formatMoney(50000)} depuis le 30/11/2026 : pense à le relancer.` });
    expect(list.find((a) => a.id === 'debt-d2')).toMatchObject({ level: 'info', text: `Remboursement de ${formatMoney(20000)} à Awa prévu le 20/12/2026.` });
  });

  it('measures the safety cushion against usual expenses', () => {
    expect(adviceList(history(), '2026-12-15').find((a) => a.id === 'cushion')).toMatchObject({ level: 'good' });
    const poor = history([], { accounts: [{ id: 'A', name: 'Espèces', type: 'cash', initialBalance: -1200000, startDate: '2026-09-01' }] });
    expect(adviceList(poor, '2026-12-15').find((a) => a.id === 'cushion')?.text).toBe("Ton disponible couvre moins d'un mois de dépenses (0) ; un repère courant est 3 mois.");
  });

  it('points out transfer fees and forgotten entries', () => {
    const list = adviceList(history([exp(2500, '2026-12-03', 'fees')]), '2026-12-15');
    expect(list.find((a) => a.id === 'fees')?.text).toBe(`${formatMoney(2500)} de frais ce mois-ci : regrouper tes retraits peut les réduire.`);
    expect(list.find((a) => a.id === 'no-entry')?.text).toBe('Rien noté depuis 12 jours : des dépenses à ajouter ?');
  });

  it('does not count a partial first month as a full month', () => {
    const late: FinanceData = {
      ...history(),
      accounts: [{ id: 'A', name: 'Espèces', type: 'cash', initialBalance: 300000, startDate: '2026-12-20' }],
      transactions: [exp(30000, '2026-12-21'), exp(30000, '2026-12-28'), exp(25000, '2027-01-05')],
    };
    const list = adviceList(late, '2027-01-08');
    expect(ids(list)).not.toContain('cushion');
    expect(ids(list)).not.toContain('drift-food');
    expect(beforeInvesting(late, '2027-01-08').surplus).toBeNull();
  });

  it('stays quiet in the first weeks and lists warnings first', () => {
    const fresh: FinanceData = { ...history(), accounts: [{ id: 'A', name: 'Espèces', type: 'cash', initialBalance: 50000, startDate: '2026-12-01' }], transactions: [exp(2000, '2026-12-14')] };
    expect(ids(adviceList(fresh, '2026-12-15'))).toEqual([]);
    const levels = adviceList(history([exp(250000, '2026-12-14')]), '2026-12-15').map((a) => a.level);
    expect(levels).toEqual([...levels].sort((a, b) => ['warn', 'info', 'good'].indexOf(a) - ['warn', 'info', 'good'].indexOf(b)));
  });
});

describe('before investing', () => {
  it('computes what is left beyond a 3-month cushion and the general checks', () => {
    const b = beforeInvesting(history(), '2026-12-15');
    expect(b.monthlyExpense).toBe(30000);
    expect(b.available).toBe(100000 + 3 * 400000 - 3 * 30000);
    expect(b.surplus).toBe(b.available - 90000);
    expect(b.checks).toEqual([
      { label: 'Matelas de 3 mois de dépenses', ok: true },
      { label: 'Aucun emprunt en cours', ok: true },
      { label: 'Aucun prêt accordé en retard', ok: true },
    ]);
    expect(beforeInvesting({ ...history(), transactions: [] , accounts: [{ id: 'A', name: 'E', type: 'cash', initialBalance: 0, startDate: '2026-12-01' }] }, '2026-12-15').surplus).toBeNull();
  });
});
