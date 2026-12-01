import { useState, type ReactNode } from 'react';
import { useFinanceData } from '@/shared/hooks/useFinance';
import { EntrySheetContext } from '../hooks/useEntrySheet';
import type { EntryOptions } from '../hooks/useEntryForm';
import { resolveEditTarget } from '../hooks/useEntryForm';
import { EntrySheet } from './EntrySheet';
import { OperationDetailSheet } from './OperationDetailSheet';

export function EntrySheetProvider({ children }: { children: ReactNode }) {
  const { data } = useFinanceData();
  const [options, setOptions] = useState<(EntryOptions & { key: number }) | null>(null);
  const target = data && options ? resolveEditTarget(data, options.tx) : undefined;
  const close = () => setOptions(null);
  return (
    <EntrySheetContext.Provider value={(o = {}) => setOptions({ ...o, key: Date.now() })}>
      {children}
      {data && options && (target && (target.type === 'adjustment' || target.type === 'debt')
        ? <OperationDetailSheet key={options.key} tx={target} onClose={close} />
        : <EntrySheet key={options.key} data={data} options={options} onClose={close} />)}
    </EntrySheetContext.Provider>
  );
}
