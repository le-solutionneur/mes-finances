import { test, assertEqual, assertTrue, assertDeepEqual, assertRejects } from './runner.js';
import { fixtureAccounts, fixtureCategories } from './fixtures.js';
import { createMemAdapter } from '../app/js/data/memdb.js';
import { Store, ValidationError, StorageError } from '../app/js/data/store.js';
import { DEFAULT_CATEGORIES } from '../app/js/data/defaults.js';
import { accountBalances } from '../app/js/logic/balances.js';

const TODAY = '2026-12-01';

function seed() {
  return {
    accounts: fixtureAccounts().map((a) => ({ ...a, startDate: '2026-09-01' })),
    categories: fixtureCategories(),
    recurring: [
      { id: 'r1', type: 'expense', amount: 75000, accountId: 'A', categoryId: 'food', note: 'Loyer', freq: 'monthly', day: 5, startDate: '2026-10-01', active: true },
      { id: 'r2', type: 'expense', amount: 1000, accountId: 'C', categoryId: 'food', note: '', freq: 'monthly', day: 5, startDate: '2026-11-01', active: true },
    ],
    goals: [{ id: 'g1', name: 'Fête', emoji: '🎉', target: 100000, archived: false }],
  };
}

async function makeStore(data = seed()) {
  const adapter = createMemAdapter(data);
  const store = new Store(adapter, { today: () => TODAY });
  await store.load();
  return { store, adapter };
}

const balanceOf = (store, id) => accountBalances(store.state.accounts, store.state.transactions).get(id);

test('store: ensureDefaults seeds the 18 default categories once', async () => {
  const { store } = await makeStore({});
  await store.ensureDefaults();
  await store.ensureDefaults();
  assertEqual(DEFAULT_CATEGORIES.length, 18);
  assertEqual(store.state.categories.length, 18);
  assertEqual(store.state.categories.filter((c) => c.kind === 'income').length, 5);
  assertTrue(!!store.feesCategoryId);
});

test('store: an invalid operation is refused and nothing is saved', async () => {
  const { store, adapter } = await makeStore();
  const err = await assertRejects(
    () => store.addTransaction({ type: 'expense', amount: 0, date: TODAY, accountId: 'A', categoryId: 'food' }),
    'Saisissez un montant supérieur à zéro.');
  assertTrue(err instanceof ValidationError);
  assertEqual(store.state.transactions.length, 0);
  assertEqual((await adapter.getAll('transactions')).length, 0);
});

test('store: addTransaction stamps ids, dates and trims the note', async () => {
  const { store } = await makeStore();
  const tx = await store.addTransaction({ type: 'expense', amount: 2500, date: TODAY, accountId: 'A', categoryId: 'food', note: '  taxi ' });
  assertTrue(typeof tx.id === 'string' && !!tx.createdAt && !!tx.updatedAt);
  assertEqual(tx.note, 'taxi');
  assertEqual(balanceOf(store, 'A'), 7500);
});

test('store: a transfer with fees creates a linked fee expense on the source account', async () => {
  const { store } = await makeStore();
  const { transfer, feeTx } = await store.addTransfer({ fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
  assertEqual(feeTx.categoryId, 'fees');
  assertEqual(feeTx.accountId, 'B');
  assertEqual(transfer.linkedId, feeTx.id);
  assertEqual(feeTx.linkedId, transfer.id);
  assertEqual(balanceOf(store, 'B'), -1000);
  assertEqual(balanceOf(store, 'A'), 60000);
});

test('store: editing a transfer fee removes and re-creates the fee expense', async () => {
  const { store } = await makeStore();
  const { transfer } = await store.addTransfer({ fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
  await store.updateTransfer(transfer.id, { fromId: 'B', toId: 'A', amount: 50000, fee: 0, date: TODAY });
  assertEqual(store.state.transactions.length, 1);
  assertEqual(store.state.transactions[0].linkedId, undefined);
  await store.updateTransfer(transfer.id, { fromId: 'B', toId: 'A', amount: 40000, fee: 500, date: TODAY });
  assertEqual(store.state.transactions.length, 2);
  assertEqual(balanceOf(store, 'B'), 9500);
  await store.updateTransfer(transfer.id, { fromId: 'B', toId: 'A', amount: 40000, fee: 700, date: TODAY });
  assertEqual(store.state.transactions.length, 2);
  assertEqual(balanceOf(store, 'B'), 9300);
});

test('store: deleting a transfer also deletes its fee', async () => {
  const { store } = await makeStore();
  const { transfer } = await store.addTransfer({ fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: TODAY });
  await store.deleteTransaction(transfer.id);
  assertEqual(store.state.transactions.length, 0);
});

test('store: adjustBalance records the gap with the real balance', async () => {
  const { store } = await makeStore();
  const adj = await store.adjustBalance('A', 9000, TODAY);
  assertDeepEqual([adj.type, adj.direction, adj.amount], ['adjustment', 'out', 1000]);
  assertEqual(balanceOf(store, 'A'), 9000);
  assertEqual(await store.adjustBalance('A', 9000, TODAY), null);
  const up = await store.adjustBalance('A', 9500, TODAY);
  assertDeepEqual([up.direction, up.amount], ['in', 500]);
});

test('store: an account can be archived only at zero balance', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.archiveAccount('A'), "Le solde du compte doit être à zéro pour l'archiver.");
  await store.adjustBalance('A', 0, TODAY);
  await store.archiveAccount('A');
  assertTrue(store.accountsById.get('A').archived);
});

test('store: setBudget keeps one record per category and month', async () => {
  const { store } = await makeStore();
  await store.setBudget('food', '2026-12', 50000);
  await store.setBudget('food', '2026-12', 60000);
  await store.setBudget('food', '2027-01', 70000);
  assertEqual(store.state.budgets.length, 2);
  assertEqual(store.state.budgets.find((b) => b.month === '2026-12').amount, 60000);
  await assertRejects(() => store.setBudget('food', '2026-12', -1), 'Saisissez un montant valide.');
});

test('store: recurring occurrences are handled oldest first', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.confirmOccurrence('r1', '2026-11-05', 75000), "Traitez d'abord l'échéance la plus ancienne.");
  const tx = await store.confirmOccurrence('r1', '2026-10-05', 80000);
  assertDeepEqual([tx.type, tx.amount, tx.recurringId, tx.date, tx.note], ['expense', 80000, 'r1', '2026-10-05', 'Loyer']);
  await store.skipOccurrence('r1', '2026-11-05');
  assertEqual(store.state.recurring.find((r) => r.id === 'r1').lastHandledDate, '2026-11-05');
  assertEqual(store.state.transactions.length, 1);
});

test('store: a recurring rule on an archived account cannot be confirmed', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.confirmOccurrence('r2', '2026-11-05', 1000), 'Ce compte est archivé.');
  assertEqual(store.state.transactions.length, 0);
  assertEqual(store.state.recurring.find((r) => r.id === 'r2').lastHandledDate, undefined);
});

test('store: goal withdrawals cannot exceed what was set aside', async () => {
  const { store } = await makeStore();
  await store.addGoalMove('g1', 'in', 20000, TODAY, '');
  await assertRejects(() => store.addGoalMove('g1', 'out', 30000, TODAY, ''), 'Vous ne pouvez pas retirer plus que le montant mis de côté.');
  await store.addGoalMove('g1', 'out', 5000, TODAY, '');
  assertEqual(store.state.goalMoves.length, 2);
  await store.closeGoal('g1');
  assertTrue(store.state.goals[0].archived);
});

test('store: loans move the account and close when fully repaid', async () => {
  const { store } = await makeStore();
  const d = await store.createDebt({ direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
  assertEqual(store.state.transactions.filter((t) => t.debtId === d.id).length, 1);
  assertEqual(balanceOf(store, 'A'), 5000);
  await assertRejects(() => store.addRepayment(d.id, { amount: 6000, date: TODAY, accountId: 'A' }), 'Le remboursement dépasse le reste dû.');
  await store.addRepayment(d.id, { amount: 5000, date: TODAY, accountId: 'A' });
  assertTrue(!!store.state.debts.find((x) => x.id === d.id).closedAt);
  assertEqual(balanceOf(store, 'A'), 10000);
  await store.deleteDebt(d.id);
  assertEqual(store.state.transactions.length, 0);
  assertEqual(store.state.debts.length, 0);
});

test('store: an old debt can be recorded without touching accounts', async () => {
  const { store } = await makeStore();
  await store.createDebt({ direction: 'borrowed', person: 'Awa', amount: 30000, date: TODAY, affectsAccounts: false });
  assertEqual(store.state.transactions.length, 0);
  await assertRejects(() => store.createDebt({ direction: 'lent', person: '  ', amount: 1, date: TODAY, affectsAccounts: false }),
    'Indiquez le nom de la personne.');
});

test('store: data persists through the adapter', async () => {
  const { store, adapter } = await makeStore();
  await store.setBudget('food', '2026-12', 50000);
  await store.addTransaction({ type: 'expense', amount: 2500, date: TODAY, accountId: 'A', categoryId: 'food' });
  await store.saveMeta('onboardingDone', true);
  const again = new Store(adapter, { today: () => TODAY });
  await again.load();
  assertDeepEqual(again.state.budgets, store.state.budgets);
  assertDeepEqual(again.state.transactions, store.state.transactions);
  assertEqual(again.state.meta.onboardingDone, true);
});

test('store: subscribers are notified once per mutation', async () => {
  const { store } = await makeStore();
  let calls = 0;
  const off = store.subscribe(() => calls++);
  await store.setBudget('fuel', '2026-12', 1);
  assertEqual(calls, 1);
  await store.addTransfer({ fromId: 'B', toId: 'A', amount: 10, fee: 1, date: TODAY });
  assertEqual(calls, 2);
  off();
  await store.setBudget('fuel', '2026-12', 2);
  assertEqual(calls, 2);
});

test('store: replaceAll restores data and settings, wipe empties everything', async () => {
  const { store, adapter } = await makeStore();
  await store.replaceAll({ accounts: fixtureAccounts().slice(0, 1), categories: [], transactions: [], budgets: [], recurring: [],
    goals: [], goalMoves: [], debts: [], settings: { theme: 'dark' } });
  assertEqual(store.state.accounts.length, 1);
  assertEqual(store.state.meta.settings.theme, 'dark');
  assertEqual(store.state.meta.onboardingDone, true);
  assertEqual((await adapter.getAll('recurring')).length, 0);
  await store.wipe();
  assertEqual(store.state.accounts.length + store.state.transactions.length + store.state.categories.length, 0);
  assertDeepEqual(store.state.meta, {});
});

test('store: saveAccount validates and appends new accounts at the end', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.saveAccount({ name: '  ', type: 'bank', initialBalance: 0, startDate: TODAY }), 'Donnez un nom au compte.');
  await assertRejects(() => store.saveAccount({ name: 'X', type: 'bank', initialBalance: 1.5, startDate: TODAY }), 'Saisissez un montant valide.');
  await assertRejects(() => store.saveAccount({ name: 'X', type: 'bank', initialBalance: 0, startDate: '2026-12-02' }),
    'La date ne peut pas être dans le futur.');
  const acc = await store.saveAccount({ name: ' Afriland ', type: 'bank', initialBalance: -5000, startDate: TODAY });
  assertDeepEqual([acc.name, acc.order, acc.archived, acc.initialBalance], ['Afriland', 3, false, -5000]);
});

test('store: an account start date cannot move after its first operation', async () => {
  const { store } = await makeStore();
  await store.addTransaction({ type: 'expense', amount: 100, date: '2026-10-10', accountId: 'A', categoryId: 'food' });
  const a = store.accountsById.get('A');
  await assertRejects(() => store.saveAccount({ ...a, startDate: '2026-11-01' }),
    'La date de début doit précéder la première opération du compte (10/10/2026).');
  await store.saveAccount({ ...a, name: 'Caisse', startDate: '2026-10-01' });
  assertEqual(store.accountsById.get('A').name, 'Caisse');
});

test('store: reorder swaps neighbours among active items of the same kind', async () => {
  const { store } = await makeStore();
  await store.reorder('accounts', 'B', -1);
  assertDeepEqual(store.state.accounts.filter((a) => !a.archived).sort((x, y) => x.order - y.order).map((a) => a.id), ['B', 'A']);
  await store.reorder('accounts', 'B', -1);
  assertDeepEqual(store.state.accounts.filter((a) => !a.archived).sort((x, y) => x.order - y.order).map((a) => a.id), ['B', 'A']);
  await store.reorder('categories', 'fees', -1);
  const expenses = store.state.categories.filter((c) => c.kind === 'expense').sort((x, y) => x.order - y.order).map((c) => c.id);
  assertDeepEqual(expenses, ['food', 'fees', 'fuel']);
});

test('store: categories are validated, and Frais cannot be archived', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.saveCategory({ name: '', kind: 'expense', emoji: '⛽' }), 'Donnez un nom à la catégorie.');
  const c = await store.saveCategory({ name: 'Carburant moto', kind: 'expense', emoji: '' });
  assertDeepEqual([c.emoji, c.order, c.archived], ['🏷️', 3, false]);
  await assertRejects(() => store.archiveCategory('fees'), 'La catégorie Frais ne peut pas être archivée.');
  await store.archiveCategory(c.id);
  assertTrue(store.categoriesById.get(c.id).archived);
  await store.unarchive('categories', c.id);
  assertEqual(store.categoriesById.get(c.id).archived, false);
});

test('store: recurring rules are validated and keep their progress when edited', async () => {
  const { store } = await makeStore();
  const base = { type: 'expense', amount: 75000, accountId: 'A', categoryId: 'food', note: 'Loyer', freq: 'monthly', day: 1, startDate: '2026-12-01' };
  await assertRejects(() => store.saveRecurring({ ...base, amount: 0 }), 'Saisissez un montant supérieur à zéro.');
  await assertRejects(() => store.saveRecurring({ ...base, accountId: 'C' }), 'Ce compte est archivé.');
  await assertRejects(() => store.saveRecurring({ ...base, categoryId: 'salary' }), 'Choisissez une catégorie de dépense.');
  await assertRejects(() => store.saveRecurring({ ...base, day: 32 }), 'Choisissez un jour entre 1 et 31.');
  await assertRejects(() => store.saveRecurring({ ...base, freq: 'weekly', weekday: 0 }), 'Choisissez un jour de la semaine.');
  await assertRejects(() => store.saveRecurring({ ...base, freq: 'yearly', month: 13 }), 'Choisissez un mois.');
  await assertRejects(() => store.saveRecurring({ ...base, endDate: '2026-11-30' }), 'La date de fin doit suivre la date de début.');
  await assertRejects(() => store.saveRecurring({ ...base, type: 'transfer', toAccountId: 'A', categoryId: undefined }), 'Choisissez deux comptes différents.');
  const rule = await store.saveRecurring(base);
  assertDeepEqual([rule.active, rule.note, rule.lastHandledDate], [true, 'Loyer', undefined]);
  await store.upsert('recurring', { ...rule, lastHandledDate: '2026-12-01' });
  const edited = await store.saveRecurring({ ...rule, amount: 80000 });
  assertDeepEqual([edited.amount, edited.lastHandledDate], [80000, '2026-12-01']);
  await store.deleteRecurring(rule.id);
  assertEqual(store.state.recurring.filter((r) => r.id === rule.id).length, 0);
});

test('store: goals are validated', async () => {
  const { store } = await makeStore();
  await assertRejects(() => store.saveGoal({ name: ' ', target: 1000 }), "Donnez un nom à l'objectif.");
  await assertRejects(() => store.saveGoal({ name: 'Moto', target: 0 }), 'Saisissez un montant supérieur à zéro.');
  await assertRejects(() => store.saveGoal({ name: 'Moto', target: 1000, deadline: '2026-02-30' }), 'Date invalide.');
  const g = await store.saveGoal({ name: ' Moto ', emoji: '', target: 450000, deadline: '2027-06-30' });
  assertDeepEqual([g.name, g.emoji, g.target, g.deadline, g.archived], ['Moto', '🎯', 450000, '2027-06-30', false]);
  const edited = await store.saveGoal({ ...g, target: 500000, deadline: '' });
  assertDeepEqual([edited.target, edited.deadline], [500000, undefined]);
});

test('store: a mistyped repayment can be deleted, which reopens the loan', async () => {
  const { store } = await makeStore();
  const d = await store.createDebt({ direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
  const r = await store.addRepayment(d.id, { amount: 5000, date: TODAY, accountId: 'A' });
  assertTrue(!!store.state.debts[0].closedAt);
  await store.deleteDebtMovement(r.id);
  assertEqual(store.state.debts[0].closedAt, undefined);
  assertEqual(balanceOf(store, 'A'), 5000);
  const opening = store.state.transactions.find((t) => t.debtId === d.id);
  await assertRejects(() => store.deleteDebtMovement(opening.id), 'Pour annuler le prêt lui-même, supprimez-le en entier.');
});

test('store: a loan can be corrected, its opening movement follows', async () => {
  const { store } = await makeStore();
  const d = await store.createDebt({ direction: 'lent', person: 'Paul', amount: 5000, date: TODAY, accountId: 'A', affectsAccounts: true });
  await store.addRepayment(d.id, { amount: 2000, date: TODAY, accountId: 'A' });
  await assertRejects(() => store.updateDebt(d.id, { person: 'Paul', amount: 1500 }), 'Le montant ne peut pas être inférieur à ce qui a déjà été remboursé.');
  await assertRejects(() => store.updateDebt(d.id, { person: ' ', amount: 5000 }), 'Indiquez le nom de la personne.');
  const u = await store.updateDebt(d.id, { person: 'Paul M.', amount: 6000, dueDate: '2026-12-31', note: 'moto' });
  assertDeepEqual([u.person, u.amount, u.dueDate, u.note], ['Paul M.', 6000, '2026-12-31', 'moto']);
  assertEqual(store.state.transactions.find((t) => t.debtId === d.id && t.direction === 'out').amount, 6000);
  assertEqual(balanceOf(store, 'A'), 10000 - 6000 + 2000);
  await store.updateDebt(d.id, { person: 'Paul M.', amount: 2000 });
  assertTrue(!!store.state.debts[0].closedAt);
});

test('store: a rule on an archived account can still be paused', async () => {
  const { store } = await makeStore();
  await store.setRuleActive('r2', false);
  assertEqual(store.state.recurring.find((r) => r.id === 'r2').active, false);
});

test('store: an unavailable storage gives a StorageError', async () => {
  const broken = new Store({ open: async () => { throw new Error('blocked'); } });
  const err = await assertRejects(() => broken.load(), "Impossible d'accéder au stockage de l'appareil.");
  assertTrue(err instanceof StorageError);
});
