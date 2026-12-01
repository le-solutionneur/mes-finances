import { useEffect, useState } from 'react';
import { useCommand } from '@/shared/hooks/useFinance';
import type { FinanceData } from '@/shared/lib/finance';
import { ensureDefaults } from '@/modules/categories/lib/commands';

// First run: default categories, and ask the browser to keep the storage (fewer evictions).
export function useBootstrap(data: FinanceData | undefined): boolean {
  const seed = useCommand(ensureDefaults);
  const [ready, setReady] = useState(false);
  const { mutateAsync } = seed;
  useEffect(() => {
    if (!data || ready) return;
    (data.categories.length ? Promise.resolve() : mutateAsync(undefined).then(() => undefined))
      .finally(() => setReady(true));
    navigator.storage?.persisted?.().then((p) => p || navigator.storage.persist()).catch(() => {});
  }, [data, ready, mutateAsync]);
  return ready;
}
