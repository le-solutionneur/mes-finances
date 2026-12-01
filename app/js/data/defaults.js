export const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Espèces', emoji: '💵' },
  { value: 'mobile', label: 'Mobile Money', emoji: '📲' },
  { value: 'bank', label: 'Banque', emoji: '🏦' },
  { value: 'other', label: 'Autre', emoji: '👛' },
];

export const ACCOUNT_COLORS = ['#2e7d32', '#ef6c00', '#1565c0', '#6a1b9a', '#c62828', '#00838f', '#5d4037', '#455a64'];

const expense = (name, emoji, color, extra = {}) => ({ name, emoji, color, kind: 'expense', ...extra });
const income = (name, emoji, color) => ({ name, emoji, color, kind: 'income' });

// Spec §5.4, names and emojis verbatim.
export const DEFAULT_CATEGORIES = [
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
