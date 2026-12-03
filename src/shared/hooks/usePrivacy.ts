import { useCallback, useSyncExternalStore } from 'react';
import { compactAmount, formatMoney } from '@/shared/lib/money';
import { MASK, maskMoney, privacy } from '@/shared/lib/privacy';

export function useHiddenAmounts(): [boolean, () => void] {
  const hidden = useSyncExternalStore(privacy.subscribe, privacy.get, privacy.get);
  return [hidden, privacy.toggle];
}

// Formatters that follow « Masquer les montants ».
export function useMoneyFormat() {
  const [hidden] = useHiddenAmounts();
  const money = useCallback((n: number) => (hidden ? maskMoney() : formatMoney(n)), [hidden]);
  const compact = useCallback((n: number) => (hidden ? MASK : compactAmount(n)), [hidden]);
  return { hidden, money, compact };
}
