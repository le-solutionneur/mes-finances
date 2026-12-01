import { applyChange, newChange, type Command } from '@/shared/lib/change';
import { parseAmount } from '@/shared/lib/money';
import type { AccountType } from '@/shared/lib/finance';
import { saveAccount } from '@/modules/accounts/lib/commands';
import { ACCOUNT_COLORS } from '@/modules/accounts/lib/defaults';

export interface AccountRow { name: string; type: AccountType; balance: string; startDate: string }

// Creates all the accounts AND marks onboarding as done in ONE change: all or nothing, safe to retry.
// With no rows (« Passer »), a cash account is created when there is none.
export const completeOnboarding: Command<{ rows: AccountRow[] }> = (data, env, { rows }) => {
  const list = rows.length || data.accounts.length ? rows : [{ name: 'Espèces', type: 'cash' as const, balance: '0', startDate: env.today }];
  const change = newChange();
  let working = data;
  list.forEach((r, i) => {
    const step = saveAccount(working, env, {
      name: r.name, type: r.type, initialBalance: parseAmount(r.balance) || 0, startDate: r.startDate,
      color: ACCOUNT_COLORS[(data.accounts.length + i) % ACCOUNT_COLORS.length],
    });
    change.puts.push(...step.puts);
    working = applyChange(working, step);
  });
  change.meta = { onboardingDone: true };
  return change;
};
