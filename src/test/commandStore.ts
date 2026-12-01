// Runs pure commands against in-memory data, like the app does against IndexedDB + the Query cache.
import { applyChange, type Command } from '@/shared/lib/change';
import { emptyData, type FinanceData } from '@/shared/lib/finance';

let counter = 0;

export function createTestStore(seed: Partial<FinanceData> = {}, today = '2026-12-01') {
  let data: FinanceData = { ...emptyData(), ...structuredClone(seed) };
  const env = { today, now: `${today}T12:00:00.000Z`, uuid: () => `id-${++counter}` };
  return {
    get state() {
      return data;
    },
    run<I, R>(cmd: Command<I, R>, input: I): R {
      const change = cmd(data, env, input);
      data = applyChange(data, change);
      return change.result as R;
    },
  };
}
