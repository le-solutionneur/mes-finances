import { useEffect } from 'react';
import type { FinanceData } from '@/shared/lib/finance';

// auto | light | dark → <html data-theme>, the CSS variables do the rest.
export function useApplyTheme(data: FinanceData | undefined) {
  const theme = data?.meta.settings?.theme || 'auto';
  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
}
