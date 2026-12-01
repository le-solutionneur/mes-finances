import { useCallback, useRef } from 'react';

// Guards a whole submit handler (save + close): a second tap is ignored while it runs,
// and after a success it stays locked — the sheet is closing, nothing must be saved twice.
// After a failure it unlocks so the user can correct and retry.
export function useSubmit(handler: () => Promise<boolean>) {
  const state = useRef<'idle' | 'running' | 'done'>('idle');
  const latest = useRef(handler);
  latest.current = handler;
  return useCallback(async () => {
    if (state.current !== 'idle') return;
    state.current = 'running';
    try {
      state.current = (await latest.current()) ? 'done' : 'idle';
    } catch (e) {
      state.current = 'idle';
      throw e;
    }
  }, []);
}
