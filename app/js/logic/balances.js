// Balances are always recomputed from the initial balances and the operations (spec §8).

export function txEffects(tx) {
  switch (tx.type) {
    case 'expense':
      return [{ accountId: tx.accountId, delta: -tx.amount }];
    case 'income':
      return [{ accountId: tx.accountId, delta: tx.amount }];
    case 'transfer':
      return [{ accountId: tx.accountId, delta: -tx.amount }, { accountId: tx.toAccountId, delta: tx.amount }];
    case 'adjustment':
    case 'debt':
      return [{ accountId: tx.accountId, delta: tx.direction === 'in' ? tx.amount : -tx.amount }];
    default:
      return [];
  }
}

export function accountBalances(accounts, transactions, asOf) {
  const result = new Map();
  for (const a of accounts) {
    result.set(a.id, !asOf || a.startDate <= asOf ? a.initialBalance || 0 : 0);
  }
  for (const tx of transactions) {
    if (asOf && tx.date > asOf) continue;
    for (const { accountId, delta } of txEffects(tx)) {
      if (result.has(accountId)) result.set(accountId, result.get(accountId) + delta);
    }
  }
  return result;
}

export function totalBalance(accounts, transactions, { asOf, includeArchived = false } = {}) {
  const balances = accountBalances(accounts, transactions, asOf);
  let total = 0;
  for (const a of accounts) {
    if (includeArchived || !a.archived) total += balances.get(a.id);
  }
  return total;
}

export function periodTotals(transactions, start, end) {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.date < start || tx.date > end) continue;
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}
