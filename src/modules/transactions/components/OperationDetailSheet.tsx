// Adjustments and loan movements are not edited in the entry form: show what they are and how to act.
import { Link } from '@tanstack/react-router';
import { Button, ErrorText, Money } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { useFinanceData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { formatDateFr } from '@/shared/lib/dates';
import type { Transaction } from '@/shared/lib/finance';
import { deleteTransaction } from '../lib/commands';

export function OperationDetailSheet({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const { data } = useFinanceData();
  const { toast, confirm } = useOverlay();
  const remove = useAction(deleteTransaction);
  const account = data?.accounts.find((a) => a.id === tx.accountId);
  const isDebt = tx.type === 'debt';
  return (
    <Sheet title={isDebt ? 'Mouvement de prêt' : 'Correction de solde'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="text-center text-4xl font-bold"><Money value={tx.direction === 'in' ? tx.amount : -tx.amount} signed colored /></div>
        <p className="text-muted">{account?.name ?? ''} · {formatDateFr(tx.date)}{tx.note ? ` · ${tx.note}` : ''}</p>
        <ErrorText message={remove.error} />
        {isDebt ? (
          <Link to="/plus/prets" onClick={onClose} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-on-primary">Gérer dans Prêts & emprunts</Link>
        ) : (
          <Button variant="danger" block onClick={async () => {
            if (!(await confirm({ title: 'Supprimer la correction ?', message: 'Le solde du compte sera recalculé sans elle.', confirmLabel: 'Supprimer', danger: true }))) return;
            if ((await remove.run({ id: tx.id })).ok) { onClose(); toast('Correction supprimée.'); }
          }}>Supprimer</Button>
        )}
      </div>
    </Sheet>
  );
}
