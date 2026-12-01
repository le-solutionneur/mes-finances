import { MAX_AMOUNT } from '@/shared/lib/money';
import { isValidISODate, formatDateShort } from '@/shared/lib/dates';
import type { Account, Category, Transaction } from '@/shared/lib/finance';

export interface ValidationContext { accountsById: Map<string, Account>; categoriesById: Map<string, Category>; today: string }

// Returns the first problem found, as the exact French message shown to the user, or null.
export function validateTransaction(tx: Partial<Transaction>, { accountsById, categoriesById, today }: ValidationContext): string | null {
  if (!Number.isInteger(tx.amount) || (tx.amount as number) <= 0) return 'Saisis un montant supérieur à zéro.';
  if ((tx.amount as number) > MAX_AMOUNT) return 'Montant trop élevé.';
  if (!isValidISODate(tx.date)) return 'Date invalide.';
  if (tx.date > today) return 'La date ne peut pas être dans le futur.';

  const ids = tx.type === 'transfer' ? [tx.accountId, tx.toAccountId] : [tx.accountId];
  const accounts = ids.map((id) => (id ? accountsById.get(id) : undefined));
  if (accounts.some((a) => !a)) return 'Choisis un compte.';
  if (accounts.some((a) => a?.archived)) return 'Ce compte est archivé.';
  for (const a of accounts as Account[]) {
    if (tx.date < a.startDate) {
      return `Cette date est antérieure au début du suivi du compte « ${a.name} » (${formatDateShort(a.startDate)}).`;
    }
  }
  if (tx.type === 'transfer' && tx.accountId === tx.toAccountId) return 'Choisis deux comptes différents.';

  if (tx.type === 'expense' || tx.type === 'income') {
    const category = tx.categoryId ? categoriesById.get(tx.categoryId) : undefined;
    if (!category || category.kind !== tx.type) {
      return tx.type === 'expense' ? 'Choisis une catégorie de dépense.' : "Choisis une catégorie d'entrée.";
    }
  }
  if ((tx.type === 'adjustment' || tx.type === 'debt') && tx.direction !== 'in' && tx.direction !== 'out') {
    return 'Sens du mouvement manquant.';
  }
  return null;
}
