import type { AccountType } from '@/shared/lib/finance';

export const ACCOUNT_TYPES: { value: AccountType; label: string; emoji: string }[] = [
  { value: 'cash', label: 'Espèces', emoji: '💵' },
  { value: 'mobile', label: 'Mobile Money', emoji: '📲' },
  { value: 'bank', label: 'Banque', emoji: '🏦' },
  { value: 'other', label: 'Autre', emoji: '👛' },
];

export const ACCOUNT_COLORS = ['#2e7d32', '#ef6c00', '#1565c0', '#6a1b9a', '#c62828', '#00838f', '#5d4037', '#455a64'];

export const accountType = (a: { type: string }) => ACCOUNT_TYPES.find((t) => t.value === a.type) || ACCOUNT_TYPES[3];
