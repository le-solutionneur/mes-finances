import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '@/shared/lib/queryClient';
import { setMeta } from '@/modules/settings/lib/commands';
import { setBudget } from '@/modules/budgets/lib/commands';
import { saveGoal } from '@/modules/goals/lib/commands';
import { financeKey, getDb, useCommand, useFinanceData } from './useFinance';
import { useAction } from './useAction';
import { useSubmit } from './useSubmit';
import type { FinanceData } from '@/shared/lib/finance';

const within = <T,>(p: Promise<T>, ms = 1500) => Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('délai dépassé : écriture en attente')), ms))]);

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;

async function mounted<T>(hook: () => T) {
  const r = renderHook(() => ({ data: useFinanceData(), hook: hook() }), { wrapper });
  await waitFor(() => expect(r.result.current.data.data).toBeTruthy());
  return r;
}

beforeEach(async () => {
  qc = createQueryClient();
  await getDb().apply({ puts: [], deletes: [], wipe: true });
});
afterEach(() => onlineManager.setOnline(true));

describe('data hooks', () => {
  it('writes even when the phone is offline (local data never waits for the network)', async () => {
    onlineManager.setOnline(false);
    const r = await mounted(() => useCommand(setMeta));
    await act(() => within(r.result.current.hook.mutateAsync({ onboardingDone: true })));
    expect(qc.getQueryData<FinanceData>(financeKey)?.meta.onboardingDone).toBe(true);
    expect((await getDb().loadAll()).meta.onboardingDone).toBe(true);
  });

  it('runs quick successive commands one after another, each on the latest data', async () => {
    const r = await mounted(() => useCommand(setBudget));
    await act(async () => {
      await Promise.all([
        r.result.current.hook.mutateAsync({ categoryId: 'food', ym: '2026-12', amount: 50000 }),
        r.result.current.hook.mutateAsync({ categoryId: 'food', ym: '2026-12', amount: 60000 }),
      ]);
    });
    const budgets = qc.getQueryData<FinanceData>(financeKey)!.budgets;
    expect(budgets).toHaveLength(1);
    expect(budgets[0].amount).toBe(60000);
  });

  it('useAction turns a validation error into a message', async () => {
    const r = await mounted(() => useAction(saveGoal));
    let ok = true;
    await act(async () => { ok = (await r.result.current.hook.run({ name: '', target: 1000 })).ok; });
    expect(ok).toBe(false);
    expect(r.result.current.hook.error).toBe("Donne un nom à l'objectif.");
  });
});

describe('useSubmit (double tap)', () => {
  it('ignores taps while running and stays locked after a success (the sheet is closing)', async () => {
    let calls = 0;
    let release: (v: boolean) => void = () => {};
    const { result } = renderHook(() => useSubmit(() => new Promise<boolean>((res) => { calls++; release = res; })));
    let first: Promise<unknown> = Promise.resolve();
    act(() => { first = result.current(); result.current(); });
    expect(calls).toBe(1);
    await act(async () => { release(true); await first; });
    await act(async () => { result.current(); });
    expect(calls).toBe(1);
  });

  it('unlocks after a failure so the user can correct and retry', async () => {
    let calls = 0;
    const { result } = renderHook(() => useSubmit(async () => { calls++; return false; }));
    await act(async () => { await result.current(); });
    await act(async () => { await result.current(); });
    expect(calls).toBe(2);
  });
});
