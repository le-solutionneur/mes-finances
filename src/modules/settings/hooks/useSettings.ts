import { useEffect, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import type { Settings } from '@/shared/lib/finance';
import { ensureDefaults } from '@/modules/categories/lib/commands';
import { setMeta, wipe } from '../lib/commands';

export function useSettings() {
  const data = useData();
  const meta = useAction(setMeta);
  const clear = useAction(wipe);
  const seed = useAction(ensureDefaults);
  const [persisted, setPersisted] = useState<string>('…');
  useEffect(() => {
    if (!navigator.storage?.persisted) { setPersisted('inconnu'); return; }
    navigator.storage.persisted().then((p) => setPersisted(p ? 'protégé' : 'non garanti (sauvegarde régulièrement)')).catch(() => setPersisted('inconnu'));
  }, []);
  const settings = data.meta.settings || {};
  return {
    theme: settings.theme || 'auto', persisted, counts: { accounts: data.accounts.length, transactions: data.transactions.length },
    error: meta.error || clear.error,
    setTheme: (theme: NonNullable<Settings['theme']>) => meta.run({ settings: { ...settings, theme } }),
    // Typing the word is required: wiping cannot be undone.
    wipe: async (typed: string) => {
      if (typed.trim().toUpperCase() !== 'EFFACER') return 'Tape EFFACER pour confirmer.';
      if (!(await clear.run(undefined)).ok) return clear.error || 'Erreur.';
      await seed.run(undefined);
      return null;
    },
  };
}
