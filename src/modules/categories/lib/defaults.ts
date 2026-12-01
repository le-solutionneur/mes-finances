import type { Category } from '@/shared/lib/finance';

type NewCategory = Omit<Category, 'id' | 'order' | 'archived'>;
const expense = (name: string, emoji: string, color: string, extra: Partial<NewCategory> = {}): NewCategory => ({ name, emoji, color, kind: 'expense', ...extra });
const income = (name: string, emoji: string, color: string): NewCategory => ({ name, emoji, color, kind: 'income' });

// Spec §5.4, names and emojis verbatim.
export const DEFAULT_CATEGORIES: NewCategory[] = [
  expense('Alimentation', '🛒', '#43a047'),
  expense('Transport & carburant', '⛽', '#fb8c00'),
  expense('Logement', '🏠', '#6d4c41'),
  expense('Eau & électricité', '💡', '#fdd835'),
  expense('Téléphone & internet', '📱', '#5e35b1'),
  expense('Santé', '💊', '#e53935'),
  expense('Éducation', '🎓', '#3949ab'),
  expense('Famille', '👨‍👩‍👧', '#d81b60'),
  expense('Restaurants & sorties', '🍽️', '#f4511e'),
  expense('Habillement', '👕', '#00897b'),
  expense('Dons & cotisations', '🤝', '#7cb342'),
  expense('Frais', '🏦', '#757575', { system: 'fees' }),
  expense('Divers', '📦', '#8d6e63'),
  income('Salaire', '💼', '#1e88e5'),
  income('Primes & indemnités', '🎁', '#8e24aa'),
  income('Ventes', '🏷️', '#00acc1'),
  income('Remboursements', '↩️', '#43a047'),
  income('Autres entrées', '➕', '#546e7a'),
];

export const CATEGORY_COLORS = ['#43a047', '#fb8c00', '#6d4c41', '#fdd835', '#5e35b1', '#e53935', '#3949ab', '#d81b60', '#00897b', '#1e88e5', '#757575', '#8d6e63'];
