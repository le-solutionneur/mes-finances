import { test, assertEqual, assertDeepEqual } from './runner.js';
import { fixtureAccounts, expense } from './fixtures.js';
import { defaultAccountId, defaultTransferAccounts, entryToInput } from '../app/js/ui/views/entry.js';

const later = (t, iso) => ({ ...t, createdAt: iso });

test('entry: the default account is the one used last for that type', () => {
  const state = {
    accounts: fixtureAccounts(),
    transactions: [
      later(expense('x', 'food', 1, '2026-11-02', { accountId: 'B' }), '2026-11-20T10:00:00Z'),
      later(expense('y', 'food', 1, '2026-11-25', { accountId: 'A' }), '2026-11-02T10:00:00Z'),
    ],
  };
  assertEqual(defaultAccountId(state, 'expense'), 'B');
});

test('entry: without history the first active account is proposed', () => {
  const accounts = fixtureAccounts().map((a) => (a.id === 'A' ? { ...a, order: 5 } : a));
  assertEqual(defaultAccountId({ accounts, transactions: [] }, 'expense'), 'B');
  assertEqual(defaultAccountId({ accounts: [], transactions: [] }, 'income'), undefined);
});

test('entry: an archived last account is not proposed', () => {
  const state = { accounts: fixtureAccounts(), transactions: [expense('x', 'food', 1, '2026-11-02', { accountId: 'C' })] };
  assertEqual(defaultAccountId(state, 'expense'), 'A');
});

test('entry: transfer fees do not change the default expense account', () => {
  const state = {
    accounts: fixtureAccounts(),
    transactions: [
      later(expense('x', 'food', 1, '2026-11-02', { accountId: 'A' }), '2026-11-02T10:00:00Z'),
      later(expense('fee', 'fees', 200, '2026-11-03', { accountId: 'B', linkedId: 'tr' }), '2026-11-03T10:00:00Z'),
    ],
  };
  assertEqual(defaultAccountId(state, 'expense'), 'A');
});

test('entry: transfers default to the last pair used, or the first two accounts', () => {
  assertDeepEqual(defaultTransferAccounts({ accounts: fixtureAccounts(), transactions: [] }), { from: 'A', to: 'B' });
  const t = { id: 't', type: 'transfer', accountId: 'B', toAccountId: 'A', amount: 1, date: '2026-11-02', createdAt: '2026-11-02T10:00:00Z' };
  assertDeepEqual(defaultTransferAccounts({ accounts: fixtureAccounts(), transactions: [t] }), { from: 'B', to: 'A' });
});

test('entry: form values become store input', () => {
  assertDeepEqual(entryToInput({ type: 'expense', amount: '12500', accountId: 'A', categoryId: 'food', date: '2026-12-01', note: ' taxi ' }),
    { type: 'expense', amount: 12500, accountId: 'A', categoryId: 'food', date: '2026-12-01', note: 'taxi' });
  assertDeepEqual(entryToInput({ type: 'transfer', amount: '50000', fee: '1000', accountId: 'B', toAccountId: 'A', date: '2026-12-01', note: '' }),
    { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: '2026-12-01', note: '' });
  assertDeepEqual(entryToInput({ type: 'transfer', amount: '', fee: '', accountId: 'B', toAccountId: 'A', date: '2026-12-01', note: '' }),
    { fromId: 'B', toId: 'A', amount: null, fee: 0, date: '2026-12-01', note: '' });
});
