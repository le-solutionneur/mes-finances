// Runs a command for a form: shows validation messages, ignores a second tap while saving.
import { useCallback, useRef, useState } from 'react';
import type { Command } from '@/shared/lib/change';
import { useCommand } from './useFinance';

export type ActionResult<R> = { ok: true; value: R } | { ok: false };

export function useAction<I, R>(command: Command<I, R>) {
  const mutation = useCommand(command);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const { mutateAsync } = mutation;
  const run = useCallback(async (input: I): Promise<ActionResult<R>> => {
    if (running.current) return { ok: false };
    running.current = true;
    setError(null);
    try {
      return { ok: true, value: await mutateAsync(input) };
    } catch (e) {
      const err = e as Error;
      setError(err?.name === 'ValidationError' ? err.message : `Erreur : ${err?.message ?? err}`);
      return { ok: false };
    } finally {
      running.current = false;
    }
  }, [mutateAsync]);
  return { run, error, setError, pending: mutation.isPending };
}
