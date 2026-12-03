import { useMemo } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { reservedTotal } from '@/modules/goals/lib/goals';
import { today } from '@/shared/lib/dates';
import { accountBalances, balanceTrend, totalBalance } from '../lib/balances';
import { activeAccounts } from '../lib/selectors';
import { accountType } from '../lib/defaults';

export function useAccountsOverview() {
  const data = useData();
  return useMemo(() => {
    const balances = accountBalances(data.accounts, data.transactions);
    const withBalance = (a: (typeof data.accounts)[number]) => ({ ...a, balance: balances.get(a.id) as number, typeInfo: accountType(a) });
    const total = totalBalance(data.accounts, data.transactions);
    const reserved = reservedTotal(data.goals, data.goalMoves);
    return {
      active: activeAccounts(data).map(withBalance),
      archived: data.accounts.filter((a) => a.archived).map(withBalance),
      total, reserved, available: total - reserved,
      trend: balanceTrend(data.accounts, data.transactions, today(), 30),
    };
  }, [data]);
}
