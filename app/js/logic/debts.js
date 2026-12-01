// A loan's account movements are 'debt' transactions linked by debtId (spec §5.10).
// Opening: out when I lend, in when I borrow. Repayments go the other way.
export function repaymentDirection(debt) {
  return debt.direction === 'lent' ? 'in' : 'out';
}

export function openingDirection(debt) {
  return debt.direction === 'lent' ? 'out' : 'in';
}

export function debtStatus(debt, transactions, today) {
  const dir = repaymentDirection(debt);
  let repaid = 0;
  for (const tx of transactions) {
    if (tx.type === 'debt' && tx.debtId === debt.id && tx.direction === dir) repaid += tx.amount;
  }
  const remaining = Math.max(0, debt.amount - repaid);
  const closed = remaining === 0;
  const overdue = !closed && !!debt.dueDate && debt.dueDate < today;
  return { repaid, remaining, closed, overdue };
}

export function debtSummary(debts, transactions) {
  let owedToMe = 0;
  let iOwe = 0;
  for (const d of debts) {
    const { remaining } = debtStatus(d, transactions, '0000-00-00');
    if (d.direction === 'lent') owedToMe += remaining;
    else iOwe += remaining;
  }
  return { owedToMe, iOwe };
}
