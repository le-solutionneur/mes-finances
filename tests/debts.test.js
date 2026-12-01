import { test, assertEqual, assertDeepEqual } from './runner.js';
import { repaymentDirection, openingDirection, debtStatus, debtSummary } from '../app/js/logic/debts.js';

const d1 = { id: 'd1', direction: 'lent', person: 'Paul', amount: 50000, date: '2026-11-01', dueDate: '2026-11-30', affectsAccounts: true };
const d2 = { id: 'd2', direction: 'borrowed', person: 'Awa', amount: 100000, date: '2026-11-01', affectsAccounts: false };
const d3 = { id: 'd3', direction: 'borrowed', person: 'Marc', amount: 40000, date: '2026-11-01', dueDate: '2026-12-31', affectsAccounts: true };
const txs = [
  { id: 'x1', type: 'debt', debtId: 'd1', direction: 'out', amount: 50000, accountId: 'A', date: '2026-11-01' },
  { id: 'x2', type: 'debt', debtId: 'd1', direction: 'in', amount: 20000, accountId: 'A', date: '2026-11-10' },
  { id: 'x3', type: 'debt', debtId: 'd1', direction: 'in', amount: 10000, accountId: 'A', date: '2026-11-20' },
  { id: 'x4', type: 'debt', debtId: 'd2', direction: 'out', amount: 100000, accountId: 'A', date: '2026-11-25' },
  { id: 'x5', type: 'debt', debtId: 'd3', direction: 'in', amount: 40000, accountId: 'A', date: '2026-11-01' },
  { id: 'x6', type: 'debt', debtId: 'd3', direction: 'out', amount: 15000, accountId: 'A', date: '2026-11-15' },
];

test('debts: directions of opening and repayments', () => {
  assertEqual(repaymentDirection(d1), 'in');
  assertEqual(openingDirection(d1), 'out');
  assertEqual(repaymentDirection(d2), 'out');
  assertEqual(openingDirection(d2), 'in');
});

test('debts: status counts repayments only', () => {
  assertDeepEqual(debtStatus(d1, txs, '2026-12-01'), { repaid: 30000, remaining: 20000, closed: false, overdue: true });
  assertDeepEqual(debtStatus(d2, txs, '2026-12-01'), { repaid: 100000, remaining: 0, closed: true, overdue: false });
  assertDeepEqual(debtStatus(d3, txs, '2026-12-01'), { repaid: 15000, remaining: 25000, closed: false, overdue: false });
});

test('debts: summary of what is owed both ways', () => {
  assertDeepEqual(debtSummary([d1, d2, d3], txs), { owedToMe: 20000, iOwe: 25000 });
});
