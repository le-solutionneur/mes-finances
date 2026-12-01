import { test, assertEqual, assertTrue, assertDeepEqual } from './runner.js';
import { fixtureAccounts, fixtureCategories, fixtureTransactions } from './fixtures.js';
import { buildBackup, validateBackup, parseBackupText, backupFileName } from '../app/js/io/backup.js';
import { SCHEMA_VERSION } from '../app/js/data/schema.js';
import { createMemAdapter } from '../app/js/data/memdb.js';
import { Store } from '../app/js/data/store.js';

function state() {
  return {
    accounts: fixtureAccounts(), categories: fixtureCategories(), transactions: fixtureTransactions(),
    budgets: [{ id: 'b1', categoryId: 'food', month: '2026-12', amount: 50000 }], recurring: [], goals: [], goalMoves: [],
    debts: [{ id: 'd1', direction: 'lent', person: 'Paul', amount: 5000, date: '2026-11-20', affectsAccounts: true, accountId: 'A' }],
    meta: { settings: { theme: 'dark' }, onboardingDone: true },
  };
}

const NOW = '2026-12-01T20:00:00.000Z';

test('backup: a backup round-trips through JSON', () => {
  const b = buildBackup(state(), NOW);
  assertEqual(b.app, 'mes-finances');
  assertEqual(b.schemaVersion, SCHEMA_VERSION);
  const back = parseBackupText(JSON.stringify(b));
  assertTrue(back.ok);
  assertDeepEqual(back.data.transactions, state().transactions);
  assertDeepEqual(back.data.settings, { theme: 'dark' });
  assertDeepEqual(back.summary, { exportedAt: NOW, accounts: 3, transactions: 7 });
});

test('backup: unreadable or foreign files are refused', () => {
  assertEqual(parseBackupText('pas du json').error, "Fichier illisible : ce n'est pas un fichier de sauvegarde valide.");
  assertEqual(validateBackup({}).error, "Ce fichier n'est pas une sauvegarde de Mes Finances.");
  assertEqual(validateBackup(null).error, "Ce fichier n'est pas une sauvegarde de Mes Finances.");
});

test('backup: a backup from a newer version is refused', () => {
  const b = buildBackup(state(), NOW);
  assertEqual(validateBackup({ ...b, schemaVersion: SCHEMA_VERSION + 1 }).error,
    "Cette sauvegarde vient d'une version plus récente de l'application. Mettez l'application à jour puis réessayez.");
});

test('backup: damaged content is refused', () => {
  const b = buildBackup(state(), NOW);
  const unknownAccount = structuredClone(b);
  unknownAccount.data.transactions[0].accountId = 'inconnu';
  assertEqual(validateBackup(unknownAccount).error, 'Sauvegarde endommagée : une opération fait référence à un compte inconnu.');
  const badAmount = structuredClone(b);
  badAmount.data.transactions[0].amount = -5;
  assertEqual(validateBackup(badAmount).error, 'Sauvegarde endommagée : montant invalide.');
  const missingStore = structuredClone(b);
  delete missingStore.data.accounts;
  assertEqual(validateBackup(missingStore).error, 'Sauvegarde endommagée : données manquantes (accounts).');
  const noId = structuredClone(b);
  delete noId.data.budgets[0].id;
  assertEqual(validateBackup(noId).error, 'Sauvegarde endommagée : élément sans identifiant.');
});

test('backup: file name carries the date', () => {
  assertEqual(backupFileName('2026-12-01'), 'mes-finances-sauvegarde-2026-12-01.json');
});

test('backup: an invalid file never reaches the store', async () => {
  const store = new Store(createMemAdapter(state()), { today: () => '2026-12-01' });
  await store.load();
  const before = structuredClone(store.state.transactions);
  const bad = buildBackup(state(), NOW);
  bad.data.transactions[0].accountId = 'inconnu';
  const r = parseBackupText(JSON.stringify(bad));
  if (r.ok) await store.replaceAll(r.data);
  assertEqual(r.ok, false);
  assertDeepEqual(store.state.transactions, before);
});
