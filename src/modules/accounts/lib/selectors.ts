import type { Account, FinanceData } from '@/shared/lib/finance';
import { byOrder } from '@/shared/lib/sort';

export const activeAccounts = (state: Pick<FinanceData, 'accounts'>): Account[] => state.accounts.filter((a) => !a.archived).sort(byOrder);
export const accountsById = (state: Pick<FinanceData, 'accounts'>) => new Map(state.accounts.map((a) => [a.id, a]));
