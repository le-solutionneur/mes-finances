// Shared test data (spec §7 shapes). Always returns fresh copies.
const ts = '2026-11-01T08:00:00.000Z';

export function fixtureAccounts() {
  return [
    { id: 'A', name: 'Espèces', type: 'cash', initialBalance: 10000, startDate: '2026-11-01', color: '#2e7d32', order: 0, archived: false, createdAt: ts, updatedAt: ts },
    { id: 'B', name: 'Orange Money', type: 'mobile', initialBalance: 50000, startDate: '2026-11-01', color: '#ef6c00', order: 1, archived: false, createdAt: ts, updatedAt: ts },
    { id: 'C', name: 'Ancienne banque', type: 'bank', initialBalance: 0, startDate: '2026-11-01', color: '#1565c0', order: 2, archived: true, createdAt: ts, updatedAt: ts },
  ];
}

export function fixtureCategories() {
  return [
    { id: 'food', name: 'Alimentation', kind: 'expense', emoji: '🛒', color: '#43a047', order: 0, archived: false, createdAt: ts, updatedAt: ts },
    { id: 'fuel', name: 'Transport & carburant', kind: 'expense', emoji: '⛽', color: '#fb8c00', order: 1, archived: false, createdAt: ts, updatedAt: ts },
    { id: 'fees', name: 'Frais', kind: 'expense', emoji: '🏦', color: '#757575', order: 2, archived: false, system: 'fees', createdAt: ts, updatedAt: ts },
    { id: 'salary', name: 'Salaire', kind: 'income', emoji: '💼', color: '#1e88e5', order: 0, archived: false, createdAt: ts, updatedAt: ts },
  ];
}

function tx(fields) {
  return { note: '', createdAt: `${fields.date}T10:00:00.000Z`, updatedAt: `${fields.date}T10:00:00.000Z`, ...fields };
}

export function fixtureTransactions() {
  return [
    tx({ id: 't1', type: 'expense', accountId: 'A', amount: 2000, categoryId: 'food', date: '2026-11-02' }),
    tx({ id: 't2', type: 'income', accountId: 'B', amount: 100000, categoryId: 'salary', date: '2026-11-05' }),
    tx({ id: 't3', type: 'transfer', accountId: 'B', toAccountId: 'A', amount: 30000, date: '2026-11-10', linkedId: 't4' }),
    tx({ id: 't4', type: 'expense', accountId: 'B', amount: 500, categoryId: 'fees', date: '2026-11-10', linkedId: 't3' }),
    tx({ id: 't5', type: 'adjustment', accountId: 'A', direction: 'in', amount: 1000, date: '2026-11-15' }),
    tx({ id: 't6', type: 'debt', accountId: 'A', direction: 'out', amount: 5000, date: '2026-11-20', debtId: 'd1' }),
    tx({ id: 't7', type: 'debt', accountId: 'A', direction: 'in', amount: 2000, date: '2026-12-01', debtId: 'd1' }),
  ];
}

export function byId(list) {
  return new Map(list.map((x) => [x.id, x]));
}

export function pick(obj, keys) {
  return Object.fromEntries(keys.map((k) => [k, obj[k]]));
}

export function expense(id, categoryId, amount, date, extra = {}) {
  return tx({ id, type: 'expense', accountId: 'A', categoryId, amount, date, ...extra });
}
