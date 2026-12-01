import { accountBalances, txEffects } from '@/modules/accounts/lib/balances';
import { ACCOUNT_TYPES } from '@/modules/accounts/lib/defaults';
import { budgetStatus } from '@/modules/budgets/lib/budgets';
import { goalProgress } from '@/modules/goals/lib/goals';
import { debtStatus } from '@/modules/debts/lib/debts';
import { monthOf, today as systemToday } from '@/shared/lib/dates';
import type { FinanceData, Transaction } from '@/shared/lib/finance';
import type { Sheet } from './xlsx';

const TYPE_LABELS: Record<string, string> = { expense: 'Dépense', income: 'Entrée', transfer: 'Transfert', adjustment: 'Ajustement', debt: 'Prêt/emprunt' };
const sortOps = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date) || String(a.createdAt).localeCompare(String(b.createdAt)) || a.id.localeCompare(b.id);

// Signed from the account's point of view; a transfer shows the amount moved, with both accounts.
const signedAmount = (tx: Transaction) => (tx.type === 'transfer' ? tx.amount : txEffects(tx)[0].delta);

export function workbookSheets(state: FinanceData, period: { from: string; to: string } | null, { budgetMonth, today = systemToday() }: { budgetMonth?: string; today?: string } = {}): Sheet[] {
  const accounts = new Map(state.accounts.map((a) => [a.id, a]));
  const categories = new Map(state.categories.map((c) => [c.id, c]));
  const name = (map: Map<string, { name: string }>, id?: string) => (id && map.get(id) ? (map.get(id) as { name: string }).name : '');

  const ops = state.transactions.filter((t) => !period || (t.date >= period.from && t.date <= period.to)).sort(sortOps)
    .map((t) => [t.date, TYPE_LABELS[t.type] || t.type, signedAmount(t), name(accounts, t.accountId),
      t.type === 'transfer' ? name(accounts, t.toAccountId) : '', name(categories, t.categoryId), t.note || '']);

  const balances = accountBalances(state.accounts, state.transactions);
  const typeLabel = (v: string) => (ACCOUNT_TYPES.find((t) => t.value === v) || { label: v }).label;
  const accountRows = state.accounts.filter((a) => !a.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((a) => [a.name, typeLabel(a.type), balances.get(a.id) as number]);

  const ym = budgetMonth || monthOf(today);
  const budgetRows = budgetStatus({ budgets: state.budgets, categories: state.categories, transactions: state.transactions, ym, today })
    .map((s) => [name(categories, s.categoryId), s.budget, s.spent, s.remaining]);
  const goalRows = state.goals.filter((g) => !g.archived).map((g) => {
    const p = goalProgress(g, state.goalMoves, today);
    return [g.name, g.target, p.saved, p.remaining, g.deadline || ''];
  });
  const debtRows = state.debts.map((d) => {
    const s = debtStatus(d, state.transactions, today);
    return [d.direction === 'lent' ? 'Prêté' : 'Emprunté', d.person, d.amount, s.repaid, s.remaining, d.dueDate || ''];
  });

  const money = (header: string) => ({ header, type: 'number' as const });
  const text = (header: string, width?: number) => ({ header, type: 'text' as const, width });
  const date = (header: string) => ({ header, type: 'date' as const });
  return [
    { name: 'Opérations', columns: [date('Date'), text('Type', 14), money('Montant'), text('Compte'), text('Vers compte'), text('Catégorie'), text('Note', 30)], rows: ops },
    { name: 'Comptes', columns: [text('Compte'), text('Type', 16), money('Solde')], rows: accountRows },
    { name: 'Budgets', columns: [text('Catégorie'), money('Budget'), money('Dépensé'), money('Reste')], rows: budgetRows },
    { name: 'Objectifs', columns: [text('Objectif'), money('Cible'), money('Mis de côté'), money('Reste'), date('Échéance')], rows: goalRows },
    { name: 'Prêts et emprunts', columns: [text('Sens', 12), text('Personne'), money('Montant'), money('Remboursé'), money('Reste'), date('Échéance')], rows: debtRows },
  ];
}

// Phones get the share sheet (« Enregistrer dans Fichiers »); computers get a normal download.
export async function saveFile(blob: Blob, fileName: string): Promise<'shared' | 'cancelled' | 'downloaded'> {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (coarse && typeof File === 'function' && navigator.canShare) {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return 'shared';
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}
