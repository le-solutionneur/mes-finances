import { MAX_AMOUNT } from './money.js';
import { isValidISODate, formatDateShort } from './dates.js';

// Returns the first problem found, as the exact French message shown to the user, or null.
export function validateTransaction(tx, { accountsById, categoriesById, today }) {
  if (!Number.isInteger(tx.amount) || tx.amount <= 0) return 'Saisissez un montant supérieur à zéro.';
  if (tx.amount > MAX_AMOUNT) return 'Montant trop élevé.';
  if (!isValidISODate(tx.date)) return 'Date invalide.';
  if (tx.date > today) return 'La date ne peut pas être dans le futur.';

  const ids = tx.type === 'transfer' ? [tx.accountId, tx.toAccountId] : [tx.accountId];
  const accounts = ids.map((id) => (id ? accountsById.get(id) : undefined));
  if (accounts.some((a) => !a)) return 'Choisissez un compte.';
  if (accounts.some((a) => a.archived)) return 'Ce compte est archivé.';
  for (const a of accounts) {
    if (tx.date < a.startDate) {
      return `Cette date est antérieure au début du suivi du compte « ${a.name} » (${formatDateShort(a.startDate)}).`;
    }
  }
  if (tx.type === 'transfer' && tx.accountId === tx.toAccountId) return 'Choisissez deux comptes différents.';

  if (tx.type === 'expense' || tx.type === 'income') {
    const category = tx.categoryId ? categoriesById.get(tx.categoryId) : undefined;
    if (!category || category.kind !== tx.type) {
      return tx.type === 'expense' ? 'Choisissez une catégorie de dépense.' : "Choisissez une catégorie d'entrée.";
    }
  }
  if ((tx.type === 'adjustment' || tx.type === 'debt') && tx.direction !== 'in' && tx.direction !== 'out') {
    return 'Sens du mouvement manquant.';
  }
  return null;
}
