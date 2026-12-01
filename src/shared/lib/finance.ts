// Data model shared by every module (same shapes and store names as v1, so v1 data and backups keep working).
export const SCHEMA_VERSION = 1;
export const STORES = ['accounts', 'categories', 'transactions', 'budgets', 'recurring', 'goals', 'goalMoves', 'debts'] as const;
export type StoreName = (typeof STORES)[number];

interface Stamped { id: string; createdAt?: string; updatedAt?: string }

export type AccountType = 'cash' | 'mobile' | 'bank' | 'other';
export interface Account extends Stamped {
  name: string; type: AccountType; initialBalance: number; startDate: string; color?: string; order?: number; archived?: boolean;
}
export interface Category extends Stamped {
  name: string; kind: 'expense' | 'income'; emoji: string; color?: string; order?: number; archived?: boolean; system?: 'fees';
}
export type TxType = 'expense' | 'income' | 'transfer' | 'adjustment' | 'debt';
export type Direction = 'in' | 'out';
export interface Transaction extends Stamped {
  type: TxType; date: string; amount: number; accountId: string; toAccountId?: string; categoryId?: string;
  direction?: Direction; note?: string; linkedId?: string; debtId?: string; recurringId?: string;
}
export interface Budget extends Stamped { categoryId: string; month: string; amount: number }
export type Frequency = 'monthly' | 'weekly' | 'yearly';
export interface RecurringRule extends Stamped {
  type: 'expense' | 'income' | 'transfer'; amount: number; accountId: string; toAccountId?: string; categoryId?: string; note?: string;
  freq: Frequency; day?: number; weekday?: number; month?: number; startDate: string; endDate?: string; lastHandledDate?: string; active: boolean;
}
export interface Goal extends Stamped { name: string; emoji?: string; target: number; deadline?: string; archived?: boolean; closedAt?: string }
export interface GoalMove extends Stamped { goalId: string; amount: number; direction: Direction; date: string; note?: string }
export interface Debt extends Stamped {
  direction: 'lent' | 'borrowed'; person: string; amount: number; date: string; dueDate?: string; note?: string;
  accountId?: string; affectsAccounts: boolean; closedAt?: string;
}
export interface Settings { theme?: 'auto' | 'light' | 'dark' }
export interface Meta { onboardingDone?: boolean; lastBackupAt?: string; settings?: Settings; [key: string]: unknown }

export interface FinanceData {
  accounts: Account[]; categories: Category[]; transactions: Transaction[]; budgets: Budget[];
  recurring: RecurringRule[]; goals: Goal[]; goalMoves: GoalMove[]; debts: Debt[]; meta: Meta;
}

export const emptyData = (): FinanceData => ({
  accounts: [], categories: [], transactions: [], budgets: [], recurring: [], goals: [], goalMoves: [], debts: [], meta: {},
});

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class StorageError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

// What a command wants written. Applied in one IndexedDB transaction.
export interface Change<R = unknown> {
  puts: { store: StoreName; rec: Stamped }[];
  deletes: { store: StoreName; id: string }[];
  meta?: Partial<Meta>;
  replace?: { data: Omit<FinanceData, 'meta'>; meta: Meta };
  wipe?: boolean;
  result?: R;
}

export interface Env { today: string; now: string; uuid: () => string }
