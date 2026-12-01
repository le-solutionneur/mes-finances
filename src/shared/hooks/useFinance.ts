// TanStack Query is the only cache: one query holds all the data, commands update it after IndexedDB.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { applyChange, makeEnv, type Command } from '@/shared/lib/change';
import { createDb, type Db } from '@/shared/lib/db';
import { today } from '@/shared/lib/dates';
import { nowIso, uuid } from '@/shared/lib/ids';
import { StorageError, type FinanceData } from '@/shared/lib/finance';

export const financeKey = ['finance'] as const;

let db: Db | null = null;
export function getDb(): Db {
  if (!db) {
    const simulate = typeof location !== 'undefined' && new URLSearchParams(location.search).has('simulate-storage-error');
    db = simulate
      ? { loadAll: () => Promise.reject(new StorageError("Impossible d'accéder au stockage de l'appareil.")), apply: () => Promise.reject(new Error('simulé')), close: () => {} }
      : createDb();
  }
  return db;
}

export function useFinanceData() {
  return useQuery({ queryKey: financeKey, queryFn: () => getDb().loadAll(), staleTime: Infinity, retry: false });
}

// Commands run one after another, each on the latest data: two quick taps can never read the same stale state.
let queue: Promise<unknown> = Promise.resolve();

export function useCommand<I, R>(command: Command<I, R>) {
  const qc = useQueryClient();
  return useMutation<R, Error, I>({
    mutationFn: (input) => {
      const run = queue.then(async () => {
        const data = qc.getQueryData<FinanceData>(financeKey);
        if (!data) throw new StorageError("Impossible d'accéder au stockage de l'appareil.");
        const change = command(data, makeEnv(today(), nowIso(), uuid), input);
        await getDb().apply(change);
        qc.setQueryData(financeKey, applyChange(data, change));
        return change.result as R;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  });
}

// Inside the app shell the data is always loaded (the root route waits for it).
export function useData(): FinanceData {
  const { data } = useFinanceData();
  if (!data) throw new Error('Données non chargées');
  return data;
}
