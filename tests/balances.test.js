import { test, assertEqual, assertDeepEqual } from './runner.js';
import { fixtureAccounts, fixtureTransactions } from './fixtures.js';
import { txEffects, accountBalances, totalBalance, periodTotals } from '../app/js/logic/balances.js';

test('balances: a transfer moves money from one account to the other', () => {
  const t3 = fixtureTransactions().find((t) => t.id === 't3');
  assertDeepEqual(txEffects(t3), [{ accountId: 'B', delta: -30000 }, { accountId: 'A', delta: 30000 }]);
});

test('balances: account balances include every movement type', () => {
  const bal = accountBalances(fixtureAccounts(), fixtureTransactions());
  assertEqual(bal.get('A'), 36000);
  assertEqual(bal.get('B'), 119500);
  assertEqual(bal.get('C'), 0);
});

test('balances: total balance ignores archived accounts unless asked', () => {
  assertEqual(totalBalance(fixtureAccounts(), fixtureTransactions()), 155500);
  const accounts = fixtureAccounts();
  accounts[2].initialBalance = 7;
  assertEqual(totalBalance(accounts, fixtureTransactions()), 155500);
  assertEqual(totalBalance(accounts, fixtureTransactions(), { includeArchived: true }), 155507);
});

test('balances: asOf limits the movements and the initial balance', () => {
  assertEqual(accountBalances(fixtureAccounts(), fixtureTransactions(), '2026-11-30').get('A'), 34000);
  assertEqual(accountBalances(fixtureAccounts(), [], '2026-10-31').get('A'), 0);
  assertEqual(totalBalance(fixtureAccounts(), fixtureTransactions(), { asOf: '2026-11-30' }), 153500);
});

test('balances: period totals count only expenses and income', () => {
  assertDeepEqual(periodTotals(fixtureTransactions(), '2026-11-01', '2026-11-30'), { income: 100000, expense: 2500, net: 97500 });
  assertDeepEqual(periodTotals(fixtureTransactions(), '2026-12-01', '2026-12-31'), { income: 0, expense: 0, net: 0 });
});
