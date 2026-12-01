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

test('store: an unavailable storage gives a StorageError', async () => {
  const broken = new Store({ open: async () => { throw new Error('blocked'); } });
  const err = await assertRejects(() => broken.load(), "Impossible d'accéder au stockage de l'appareil.");
  assertTrue(err instanceof StorageError);
});
