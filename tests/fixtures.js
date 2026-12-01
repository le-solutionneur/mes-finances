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

export function fixtureState() {
  return {
    accounts: fixtureAccounts(),
    categories: fixtureCategories(),
    transactions: fixtureTransactions(),
    budgets: [{ id: 'b1', categoryId: 'food', month: '2026-11', amount: 50000 }],
    recurring: [],
    goals: [{ id: 'g1', name: 'Fête', emoji: '🎉', target: 300000, deadline: '2027-05-31', archived: false }],
    goalMoves: [{ id: 'm1', goalId: 'g1', amount: 100000, direction: 'in', date: '2026-11-03' }],
    debts: [{ id: 'd1', direction: 'lent', person: 'Paul', amount: 5000, date: '2026-11-20', dueDate: '2026-12-20', affectsAccounts: true, accountId: 'A' }],
    meta: {},
  };
}

// Readers for "stored" (uncompressed) zip archives, used to inspect generated .xlsx files.
function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

function zipEntries(bytes) {
  const eocd = bytes.length - 22;
  const count = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    const n = u16(bytes, p + 28);
    const e = u16(bytes, p + 30);
    const c = u16(bytes, p + 32);
    out.push({
      name: new TextDecoder().decode(bytes.slice(p + 46, p + 46 + n)),
      size: u32(bytes, p + 24),
      offset: u32(bytes, p + 42),
    });
    p += 46 + n + e + c;
  }
  return out;
}

export function listZipNames(bytes) {
  return zipEntries(bytes).map((e) => e.name);
}

export function readZipText(bytes, name) {
  const entry = zipEntries(bytes).find((e) => e.name === name);
  const start = entry.offset + 30 + u16(bytes, entry.offset + 26) + u16(bytes, entry.offset + 28);
  return new TextDecoder().decode(bytes.slice(start, start + entry.size));
}
