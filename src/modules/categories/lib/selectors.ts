import type { Category, FinanceData } from '@/shared/lib/finance';
import { byOrder } from '@/shared/lib/sort';

export const activeCategories = (state: Pick<FinanceData, 'categories'>, kind?: 'expense' | 'income'): Category[] =>
  state.categories.filter((c) => !c.archived && (!kind || c.kind === kind)).sort(byOrder);
export const categoriesById = (state: Pick<FinanceData, 'categories'>) => new Map(state.categories.map((c) => [c.id, c]));
export const feesCategoryId = (state: Pick<FinanceData, 'categories'>) => state.categories.find((c) => c.system === 'fees')?.id;
