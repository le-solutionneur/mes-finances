// Opens the quick-entry sheet from anywhere (tab bar « + », lists, ?saisie).
import { createContext, useContext } from 'react';
import type { EntryOptions } from './useEntryForm';

export const EntrySheetContext = createContext<((options?: EntryOptions) => void) | null>(null);

export function useEntrySheet() {
  const open = useContext(EntrySheetContext);
  if (!open) throw new Error('EntrySheetProvider manquant');
  return open;
}
