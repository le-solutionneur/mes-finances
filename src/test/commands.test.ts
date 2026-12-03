import { describe, expect, it } from 'vitest';
import { fixtureAccounts, fixtureCategories, fixtureTransactions } from './fixtures';
import { createTestStore } from './commandStore';
import { accountBalances } from '@/modules/accounts/lib/balances';
import { addTransaction, addTransfer, deleteTransaction, restoreTransactions, updateTransfer, withLinked } from '@/modules/transactions/lib/commands';
import { adjustBalance, archiveAccount, reorderAccount, saveAccount } from '@/modules/accounts/lib/commands';
import { archiveCategory, ensureDefaults, reorderCategory, saveCategory, unarchiveCategory } from '@/modules/categories/lib/commands';
import { setBudget } from '@/modules/budgets/lib/commands';
import { confirmOccurrence, deleteRecurring, saveRecurring, setRuleActive, skipOccurrence } from '@/modules/recurring/lib/commands';
import { addGoalMove, closeGoal, saveGoal } from '@/modules/goals/lib/commands';
import { addRepayment, createDebt, deleteDebt, deleteDebtMovement, updateDebt } from '@/modules/debts/lib/commands';
import { restoreBackup, setMeta, wipe } from '@/modules/settings/lib/commands';
import { buildBackup, parseBackupText } from '@/modules/backup/lib/backup';
import type { FinanceData } from '@/shared/lib/finance';

const TODAY = '2026-12-01';

function seed(): Partial<FinanceData> {
  return {
    accounts: fixtureAccounts().map((a: object) => ({ ...a, startDate: '2026-09-01' })),
    categories: fixtureCategories(),
    recurring: [
      { id: 'r1', type: 'expense', amount: 75000, accountId: 'A', categoryId: 'food', note: 'Loyer', freq: 'monthly', day: 5, startDate: '2026-10-01', active: true },
      { id: 'r2', type: 'expense', amount: 1000, accountId: 'C', categoryId: 'food', note: '', freq: 'monthly', day: 5, startDate: '2026-11-01', active: true },
    ],
    goals: [{ id: 'g1', name: 'Fête', emoji: '🎉', target: 100000, archived: false }],
  } as Partial<FinanceData>;
}

const balanceOf = (s: { state: FinanceData }, id: string) => accountBalances(s.state.accounts, s.state.transactions).get(id);

describe('categories', () => {
  it('ensureDefaults seeds the 18 default categories once', () => {
    const s = createTestStore({}, TODAY);
    s.run(ensureDefaults, undefined);
    s.run(ensureDefaults, undefined);
    expect(s.state.categories).toHaveLength(18);
    expect(s.state.categories.filter((c) => c.kind === 'income')).toHaveLength(5);
    expect(s.state.categories.some((c) => c.system === 'fees')).toBe(true);
  });

  it('are validated, and Frais cannot be archived', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(saveCategory, { name: '', kind: 'expense', emoji: '⛽' })).toThrow('Donne un nom à la catégorie.');
    const c = s.run(saveCategory, { name: 'Carburant moto', kind: 'expense', emoji: '' });
    expect([c.emoji, c.order, c.archived]).toEqual(['🏷️', 3, false]);
    expect(() => s.run(archiveCategory, { id: 'fees' })).toThrow('La catégorie Frais ne peut pas être archivée.');
    s.run(archiveCategory, { id: c.id });
    expect(s.state.categories.find((x) => x.id === c.id)?.archived).toBe(true);
    s.run(unarchiveCategory, { id: c.id });
    expect(s.state.categories.find((x) => x.id === c.id)?.archived).toBe(false);
  });

  it('reorder swaps neighbours of the same kind', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(reorderCategory, { id: 'fees', delta: -1 });
    expect(s.state.categories.filter((c) => c.kind === 'expense').sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((c) => c.id)).toEqual(['food', 'fees', 'fuel']);
  });
});

describe('transactions', () => {
  it('an invalid operation is refused and nothing is written', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(addTransaction, { type: 'expense', amount: 0, date: TODAY, accountId: 'A', categoryId: 'food' })).toThrow('Saisis un montant supérieur à zéro.');
    expect(s.state.transactions).toHaveLength(0);
  });

  it('addTransaction stamps ids and trims the note', () => {
    const s = createTestStore(seed(), TODAY);
    const tx = s.run(addTransaction, { type: 'expense', amount: 2500, date: TODAY, accountId: 'A', categoryId: 'food', note: '  taxi ' });
    expect(tx.id && tx.createdAt && tx.updatedAt).toBeTruthy();
    expect(tx.note).toBe('taxi');
    expect(balanceOf(s, 'A')).toBe(7500);
  });

  it('a transfer with fees creates a linked fee expense on the source account', () => {
    const s = createTestStore(seed(), TODAY);
    const { transfer, feeTx } = s.run(addTransfer, { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
    expect(feeTx?.categoryId).toBe('fees');
    expect(feeTx?.accountId).toBe('B');
    expect(transfer.linkedId).toBe(feeTx?.id);
    expect(feeTx?.linkedId).toBe(transfer.id);
    expect(balanceOf(s, 'B')).toBe(-1000);
    expect(balanceOf(s, 'A')).toBe(60000);
  });

  it('editing a transfer fee removes and re-creates the fee expense', () => {
    const s = createTestStore(seed(), TODAY);
    const { transfer } = s.run(addTransfer, { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
    s.run(updateTransfer, { id: transfer.id, fromId: 'B', toId: 'A', amount: 50000, fee: 0, date: TODAY });
    expect(s.state.transactions).toHaveLength(1);
    expect(s.state.transactions[0].linkedId).toBeUndefined();
    s.run(updateTransfer, { id: transfer.id, fromId: 'B', toId: 'A', amount: 40000, fee: 500, date: TODAY });
    expect(s.state.transactions).toHaveLength(2);
    expect(balanceOf(s, 'B')).toBe(9500);
    s.run(updateTransfer, { id: transfer.id, fromId: 'B', toId: 'A', amount: 40000, fee: 700, date: TODAY });
    expect(s.state.transactions).toHaveLength(2);
    expect(balanceOf(s, 'B')).toBe(9300);
  });

  it('deleting a transfer also deletes its fee', () => {
    const s = createTestStore(seed(), TODAY);
    const { transfer } = s.run(addTransfer, { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
    s.run(deleteTransaction, { id: transfer.id });
    expect(s.state.transactions).toHaveLength(0);
  });

  it('restoreTransactions puts back a deleted transfer with its fee', () => {
    const s = createTestStore(seed(), TODAY);
    const { transfer } = s.run(addTransfer, { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
    const before = accountBalances(s.state.accounts, s.state.transactions);
    const removed = withLinked(s.state, transfer.id);
    expect(removed).toHaveLength(2);
    s.run(deleteTransaction, { id: transfer.id });
    s.run(restoreTransactions, { txs: removed });
    expect(s.state.transactions).toHaveLength(2);
    expect(accountBalances(s.state.accounts, s.state.transactions)).toEqual(before);
  });
});

describe('accounts', () => {
  it('adjustBalance records the gap with the real balance', () => {
    const s = createTestStore(seed(), TODAY);
    const adj = s.run(adjustBalance, { accountId: 'A', realBalance: 9000, date: TODAY });
    expect([adj?.type, adj?.direction, adj?.amount]).toEqual(['adjustment', 'out', 1000]);
    expect(s.run(adjustBalance, { accountId: 'A', realBalance: 9000, date: TODAY })).toBeNull();
    const up = s.run(adjustBalance, { accountId: 'A', realBalance: 9500, date: TODAY });
    expect([up?.direction, up?.amount]).toEqual(['in', 500]);
  });

  it('can be archived only at zero balance', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(archiveAccount, { id: 'A' })).toThrow("Le solde du compte doit être à zéro pour l'archiver.");
    s.run(adjustBalance, { accountId: 'A', realBalance: 0, date: TODAY });
    s.run(archiveAccount, { id: 'A' });
    expect(s.state.accounts.find((a) => a.id === 'A')?.archived).toBe(true);
  });

  it('saveAccount validates and appends new accounts at the end', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(saveAccount, { name: '  ', type: 'bank', initialBalance: 0, startDate: TODAY })).toThrow('Donne un nom au compte.');
    expect(() => s.run(saveAccount, { name: 'X', type: 'bank', initialBalance: 1.5, startDate: TODAY })).toThrow('Saisis un montant valide.');
    expect(() => s.run(saveAccount, { name: 'X', type: 'bank', initialBalance: 0, startDate: '2026-12-02' })).toThrow('La date ne peut pas être dans le futur.');
    const acc = s.run(saveAccount, { name: ' Afriland ', type: 'bank', initialBalance: -5000, startDate: TODAY });
    expect([acc.name, acc.order, acc.archived, acc.initialBalance]).toEqual(['Afriland', 3, false, -5000]);
  });

  it('a start date cannot move after the first operation', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(addTransaction, { type: 'expense', amount: 100, date: '2026-10-10', accountId: 'A', categoryId: 'food' });
    const a = s.state.accounts.find((x) => x.id === 'A')!;
    expect(() => s.run(saveAccount, { ...a, startDate: '2026-11-01' })).toThrow('La date de début doit précéder la première opération du compte (10/10/2026).');
    s.run(saveAccount, { ...a, name: 'Caisse', startDate: '2026-10-01' });
    expect(s.state.accounts.find((x) => x.id === 'A')?.name).toBe('Caisse');
  });

  it('reorder keeps a stable order at the edges', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(reorderAccount, { id: 'B', delta: -1 });
    s.run(reorderAccount, { id: 'B', delta: -1 });
    expect(s.state.accounts.filter((a) => !a.archived).sort((x, y) => (x.order ?? 0) - (y.order ?? 0)).map((a) => a.id)).toEqual(['B', 'A']);
  });
});

describe('budgets', () => {
  it('one record per category and month', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(setBudget, { categoryId: 'food', ym: '2026-12', amount: 50000 });
    s.run(setBudget, { categoryId: 'food', ym: '2026-12', amount: 60000 });
    s.run(setBudget, { categoryId: 'food', ym: '2027-01', amount: 70000 });
    expect(s.state.budgets).toHaveLength(2);
    expect(s.state.budgets.find((b) => b.month === '2026-12')?.amount).toBe(60000);
    expect(() => s.run(setBudget, { categoryId: 'food', ym: '2026-12', amount: -1 })).toThrow('Saisis un montant valide.');
  });
});

describe('recurring', () => {
  it('occurrences are handled oldest first', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(confirmOccurrence, { ruleId: 'r1', date: '2026-11-05', amount: 75000 })).toThrow("Traite d'abord l'échéance la plus ancienne.");
    const tx = s.run(confirmOccurrence, { ruleId: 'r1', date: '2026-10-05', amount: 80000 });
    expect([tx.type, tx.amount, tx.recurringId, tx.date, tx.note]).toEqual(['expense', 80000, 'r1', '2026-10-05', 'Loyer']);
    s.run(skipOccurrence, { ruleId: 'r1', date: '2026-11-05' });
    expect(s.state.recurring.find((r) => r.id === 'r1')?.lastHandledDate).toBe('2026-11-05');
    expect(s.state.transactions).toHaveLength(1);
  });

  it('a rule on an archived account cannot be confirmed but can be paused', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(confirmOccurrence, { ruleId: 'r2', date: '2026-11-05', amount: 1000 })).toThrow('Ce compte est archivé.');
    expect(s.state.transactions).toHaveLength(0);
    s.run(setRuleActive, { id: 'r2', active: false });
    expect(s.state.recurring.find((r) => r.id === 'r2')?.active).toBe(false);
  });

  it('rules are validated and keep their progress when edited', () => {
    const s = createTestStore(seed(), TODAY);
    const base = { type: 'expense' as const, amount: 75000, accountId: 'A', categoryId: 'food', note: 'Loyer', freq: 'monthly' as const, day: 1, startDate: '2026-12-01' };
    expect(() => s.run(saveRecurring, { ...base, amount: 0 })).toThrow('Saisis un montant supérieur à zéro.');
    expect(() => s.run(saveRecurring, { ...base, accountId: 'C' })).toThrow('Ce compte est archivé.');
    expect(() => s.run(saveRecurring, { ...base, categoryId: 'salary' })).toThrow('Choisis une catégorie de dépense.');
    expect(() => s.run(saveRecurring, { ...base, day: 32 })).toThrow('Choisis un jour entre 1 et 31.');
    expect(() => s.run(saveRecurring, { ...base, freq: 'weekly', weekday: 0 })).toThrow('Choisis un jour de la semaine.');
    expect(() => s.run(saveRecurring, { ...base, freq: 'yearly', month: 13 })).toThrow('Choisis un mois.');
    expect(() => s.run(saveRecurring, { ...base, endDate: '2026-11-30' })).toThrow('La date de fin doit suivre la date de début.');
    expect(() => s.run(saveRecurring, { ...base, type: 'transfer', toAccountId: 'A', categoryId: undefined })).toThrow('Choisis deux comptes différents.');
    const rule = s.run(saveRecurring, base);
    expect([rule.active, rule.note, rule.lastHandledDate]).toEqual([true, 'Loyer', undefined]);
    s.run(skipOccurrence, { ruleId: rule.id, date: '2026-12-01' });
    const edited = s.run(saveRecurring, { ...s.state.recurring.find((r) => r.id === rule.id)!, amount: 80000 });
    expect([edited.amount, edited.lastHandledDate]).toEqual([80000, '2026-12-01']);
    s.run(deleteRecurring, { id: rule.id });
    expect(s.state.recurring.some((r) => r.id === rule.id)).toBe(false);
  });
});

describe('goals', () => {
  it('are validated', () => {
    const s = createTestStore(seed(), TODAY);
    expect(() => s.run(saveGoal, { name: ' ', target: 1000 })).toThrow("Donne un nom à l'objectif.");
    expect(() => s.run(saveGoal, { name: 'Moto', target: 0 })).toThrow('Saisis un montant supérieur à zéro.');
    expect(() => s.run(saveGoal, { name: 'Moto', target: 1000, deadline: '2026-02-30' })).toThrow('Date invalide.');
    const g = s.run(saveGoal, { name: ' Moto ', emoji: '', target: 450000, deadline: '2027-06-30' });
    expect([g.name, g.emoji, g.target, g.deadline, g.archived]).toEqual(['Moto', '🎯', 450000, '2027-06-30', false]);
  });

  it('withdrawals cannot exceed what was set aside', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(addGoalMove, { goalId: 'g1', direction: 'in', amount: 20000, date: TODAY });
    expect(() => s.run(addGoalMove, { goalId: 'g1', direction: 'out', amount: 30000, date: TODAY })).toThrow('Tu ne peux pas retirer plus que le montant mis de côté.');
    s.run(addGoalMove, { goalId: 'g1', direction: 'out', amount: 5000, date: TODAY });
    expect(s.state.goalMoves).toHaveLength(2);
    s.run(closeGoal, { id: 'g1' });
    expect(s.state.goals[0].archived).toBe(true);
  });
});

describe('debts', () => {
  it('loans move the account and close when fully repaid', () => {
    const s = createTestStore(seed(), TODAY);
    const d = s.run(createDebt, { direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
    expect(balanceOf(s, 'A')).toBe(5000);
    expect(() => s.run(addRepayment, { debtId: d.id, amount: 6000, date: TODAY, accountId: 'A' })).toThrow('Le remboursement dépasse le reste dû.');
    s.run(addRepayment, { debtId: d.id, amount: 5000, date: TODAY, accountId: 'A' });
    expect(s.state.debts[0].closedAt).toBeTruthy();
    expect(balanceOf(s, 'A')).toBe(10000);
    s.run(deleteDebt, { id: d.id });
    expect(s.state.transactions).toHaveLength(0);
    expect(s.state.debts).toHaveLength(0);
  });

  it('an old debt can be recorded without touching accounts; the person is required', () => {
    const s = createTestStore(seed(), TODAY);
    s.run(createDebt, { direction: 'borrowed', person: 'Awa', amount: 30000, date: TODAY, affectsAccounts: false });
    expect(s.state.transactions).toHaveLength(0);
    expect(() => s.run(createDebt, { direction: 'lent', person: '  ', amount: 1, date: TODAY, affectsAccounts: false })).toThrow('Indique le nom de la personne.');
  });

  it('a mistyped repayment can be deleted, which reopens the loan', () => {
    const s = createTestStore(seed(), TODAY);
    const d = s.run(createDebt, { direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
    const r = s.run(addRepayment, { debtId: d.id, amount: 5000, date: TODAY, accountId: 'A' });
    expect(s.state.debts[0].closedAt).toBeTruthy();
    s.run(deleteDebtMovement, { id: r.id });
    expect(s.state.debts[0].closedAt).toBeUndefined();
    expect(balanceOf(s, 'A')).toBe(5000);
    const opening = s.state.transactions.find((t) => t.debtId === d.id)!;
    expect(() => s.run(deleteDebtMovement, { id: opening.id })).toThrow('Pour annuler le prêt lui-même, supprime-le en entier.');
  });

  it('a loan can be corrected, its opening movement follows', () => {
    const s = createTestStore(seed(), TODAY);
    const d = s.run(createDebt, { direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
    s.run(addRepayment, { debtId: d.id, amount: 2000, date: TODAY, accountId: 'A' });
    expect(() => s.run(updateDebt, { id: d.id, person: 'Paul', amount: 1500 })).toThrow('Le montant ne peut pas être inférieur à ce qui a déjà été remboursé.');
    expect(() => s.run(updateDebt, { id: d.id, person: ' ', amount: 5000 })).toThrow('Indique le nom de la personne.');
    const u = s.run(updateDebt, { id: d.id, person: 'Paul M.', amount: 6000, dueDate: '2026-12-31', note: 'moto' });
    expect([u.person, u.amount, u.dueDate, u.note]).toEqual(['Paul M.', 6000, '2026-12-31', 'moto']);
    expect(s.state.transactions.find((t) => t.debtId === d.id && t.direction === 'out')?.amount).toBe(6000);
    expect(balanceOf(s, 'A')).toBe(10000 - 6000 + 2000);
    s.run(updateDebt, { id: d.id, person: 'Paul M.', amount: 2000 });
    expect(s.state.debts[0].closedAt).toBeTruthy();
  });
});

describe('settings', () => {
  it('restore replaces data and settings, keeps the app out of onboarding; wipe empties everything', () => {
    const s = createTestStore({ ...seed(), meta: { lastBackupAt: 'x' } }, TODAY);
    const backup = buildBackup({ ...(seed() as FinanceData), transactions: fixtureTransactions(), budgets: [], goalMoves: [], debts: [], meta: { settings: { theme: 'dark' } } }, TODAY);
    const parsed = parseBackupText(JSON.stringify(backup));
    if (!parsed.ok) throw new Error(parsed.error);
    s.run(restoreBackup, { data: parsed.data });
    expect(s.state.transactions).toHaveLength(7);
    expect(s.state.meta).toEqual({ onboardingDone: true, settings: { theme: 'dark' }, lastBackupAt: 'x' });
    s.run(setMeta, { onboardingDone: true, lastBackupAt: 'y' });
    expect(s.state.meta.lastBackupAt).toBe('y');
    s.run(wipe, undefined);
    expect(s.state.accounts.length + s.state.transactions.length + s.state.categories.length).toBe(0);
    expect(s.state.meta).toEqual({});
  });

  it('an invalid backup never reaches the data', () => {
    const s = createTestStore(seed(), TODAY);
    const bad = buildBackup({ ...(seed() as FinanceData), transactions: fixtureTransactions(), budgets: [], goalMoves: [], debts: [], meta: {} }, TODAY);
    (bad.data as { transactions: { accountId: string }[] }).transactions[0].accountId = 'inconnu';
    const parsed = parseBackupText(JSON.stringify(bad));
    if (parsed.ok) s.run(restoreBackup, { data: parsed.data });
    expect(parsed.ok).toBe(false);
    expect(s.state.transactions).toHaveLength(0);
  });
});
