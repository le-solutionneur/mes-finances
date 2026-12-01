import { test, assertEqual, assertDeepEqual } from './runner.js';
import { createIdbAdapter } from '../app/js/data/db.js';
import { Store } from '../app/js/data/store.js';
import { fixtureAccounts } from './fixtures.js';

const NAME = 'mes-finances-test';

function deleteDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.deleteDatabase(NAME);
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
}

test('db: IndexedDB adapter round-trips records, meta and full replacement', async () => {
  await deleteDb();
  const db = createIdbAdapter(NAME);
  await db.open();
  const [a, b] = fixtureAccounts();
  await db.put('accounts', a);
  await db.put('accounts', b);
  assertDeepEqual((await db.getAll('accounts')).map((x) => x.id).sort(), ['A', 'B']);
  await db.delete('accounts', 'A');
  assertDeepEqual(await db.getAll('accounts'), [b]);
  await db.setMeta('onboardingDone', true);
  await db.setMeta('settings', { theme: 'dark' });
  assertDeepEqual(await db.getMeta(), { onboardingDone: true, settings: { theme: 'dark' } });
  await db.replaceAll({ accounts: [a], categories: [], transactions: [], budgets: [], recurring: [], goals: [], goalMoves: [], debts: [] },
    { lastBackupAt: 'x' });
  assertDeepEqual(await db.getAll('accounts'), [a]);
  assertDeepEqual(await db.getMeta(), { lastBackupAt: 'x' });
  db.close();
});

test('db: a Store on IndexedDB reloads its data', async () => {
  const s1 = new Store(createIdbAdapter(NAME), { today: () => '2026-12-01' });
  await s1.load();
  await s1.addTransaction({ type: 'adjustment', direction: 'in', amount: 5, date: '2026-12-01', accountId: 'A' });
  s1.adapter.close();
  const s2 = new Store(createIdbAdapter(NAME));
  await s2.load();
  assertEqual(s2.state.transactions.length, 1);
  assertEqual(s2.state.transactions[0].amount, 5);
  s2.adapter.close();
  await deleteDb();
});
