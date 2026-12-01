import { useState } from 'react';
import { AmountDisplay, Badge, Button, Card, Chips, EmptyState, ErrorText, IconButton, Keypad, ListRow, Money, Segmented } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { AmountInput, DateInput, Field, Group, TextInput } from '@/shared/components/form';
import { formatDateShort } from '@/shared/lib/dates';
import { formatAmount } from '@/shared/lib/money';
import type { Debt } from '@/shared/lib/finance';
import { useDebtCreate, useDebtDetail, useDebtEdit, useDebts, useRepayment } from '../hooks/useDebts';

function CreateSheet({ onClose }: { onClose: () => void }) {
  const c = useDebtCreate();
  const { toast } = useOverlay();
  const { form } = c;
  return (
    <Sheet title="Nouveau prêt ou emprunt" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Segmented options={[{ value: 'lent', label: "J'ai prêté" }, { value: 'borrowed', label: "J'ai emprunté" }]} value={form.direction} onChange={(v) => c.set({ direction: v })} />
        <ErrorText message={c.error} />
        <div className="grid grid-cols-2 gap-2.5">
          <Field label={form.direction === 'lent' ? 'À qui' : 'Auprès de qui'}><TextInput maxLength={40} value={form.person} onChange={(v) => c.set({ person: v })} /></Field>
          <Field label="Montant (FCFA)"><AmountInput value={form.amount} onChange={(v) => c.set({ amount: v })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Date"><DateInput value={form.date} max={c.today} onChange={(v) => c.set({ date: v })} /></Field>
          <Field label="Échéance (facultatif)"><DateInput value={form.dueDate} onChange={(v) => c.set({ dueDate: v })} /></Field>
        </div>
        {form.affectsAccounts && (
          <Group label={form.direction === 'lent' ? "L'argent est sorti de" : "L'argent est arrivé sur"}>
            <Chips line options={c.accounts} value={form.accountId} onChange={(v) => c.set({ accountId: v })} />
          </Group>
        )}
        <label className="flex min-h-11 items-center gap-2.5">
          <input type="checkbox" className="h-[22px] w-[22px] accent-primary" checked={!form.affectsAccounts} onChange={(e) => c.set({ affectsAccounts: !e.target.checked })} />
          <span>Ne pas toucher aux comptes (dette antérieure à l'application)</span>
        </label>
        <Field label="Note"><TextInput maxLength={60} value={form.note} onChange={(v) => c.set({ note: v })} /></Field>
        <Button block onClick={async () => { if (await c.save()) { onClose(); toast('Enregistré.'); } }}>Enregistrer</Button>
      </div>
    </Sheet>
  );
}

function EditSheet({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const e = useDebtEdit(debt);
  const { toast } = useOverlay();
  return (
    <Sheet title="Corriger" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <ErrorText message={e.error} />
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Personne"><TextInput maxLength={40} value={e.form.person} onChange={(v) => e.set({ person: v })} /></Field>
          <Field label="Montant (FCFA)"><AmountInput value={e.form.amount} onChange={(v) => e.set({ amount: v })} /></Field>
        </div>
        <Field label="Échéance (facultatif)"><DateInput value={e.form.dueDate} onChange={(v) => e.set({ dueDate: v })} /></Field>
        <Field label="Note"><TextInput maxLength={60} value={e.form.note} onChange={(v) => e.set({ note: v })} /></Field>
        {debt.affectsAccounts && <p className="text-sm text-muted">Changer le montant corrige aussi le mouvement de départ sur le compte.</p>}
        <Button block onClick={async () => { if (await e.save()) { onClose(); toast('Prêt corrigé.'); } }}>Enregistrer</Button>
      </div>
    </Sheet>
  );
}

function RepaymentSheet({ debt, remaining, onClose }: { debt: Debt; remaining: number; onClose: () => void }) {
  const r = useRepayment(debt, remaining);
  const { toast } = useOverlay();
  const save = async () => { if (await r.save()) { onClose(); toast('Remboursement enregistré.'); } };
  return (
    <Sheet title={debt.direction === 'lent' ? `${debt.person} me rembourse` : `Je rembourse ${debt.person}`} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        <AmountDisplay amount={r.amount} />
        <ErrorText message={r.error} />
        <Chips line options={r.accounts} value={r.accountId} onChange={r.setAccountId} />
        <DateInput aria-label="Date" value={r.date} max={r.today} onChange={r.setDate} />
        <Keypad onPress={r.press} onSubmit={save} />
      </div>
    </Sheet>
  );
}

function DetailSheet({ debt, onClose, onRepay, onEdit }: { debt: Debt; onClose: () => void; onRepay: (remaining: number) => void; onEdit: () => void }) {
  const d = useDebtDetail(debt);
  const { toast, confirm } = useOverlay();
  return (
    <Sheet title={`${debt.direction === 'lent' ? 'Prêt à' : 'Emprunt à'} ${debt.person}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Card className="grid grid-cols-3 gap-2 text-center">
          <div><div className="text-xs text-muted">Montant</div><div className="font-bold"><Money value={debt.amount} /></div></div>
          <div><div className="text-xs text-muted">Remboursé</div><div className="font-bold"><Money value={d.status.repaid} /></div></div>
          <div><div className="text-xs text-muted">Reste</div><div className="font-bold"><Money value={d.status.remaining} /></div></div>
        </Card>
        <p className="text-sm text-muted">Le {formatDateShort(debt.date)}{debt.dueDate ? ` · échéance ${formatDateShort(debt.dueDate)}` : ''}{debt.note ? ` · ${debt.note}` : ''}{debt.affectsAccounts ? '' : ' · hors comptes'}</p>
        <ErrorText message={d.error} />
        {d.repayments.length > 0 && (
          <Card tight>
            {d.repayments.map((r) => (
              <ListRow key={r.tx.id} title={formatDateShort(r.tx.date)} sub={r.account} end={(
                <span className="flex items-center gap-1"><Money value={r.tx.amount} />
                  <IconButton label={`Supprimer le remboursement du ${formatDateShort(r.tx.date)}`} className="text-base" onClick={async () => {
                    if (!(await confirm({ title: 'Supprimer ce remboursement ?', message: `${formatAmount(r.tx.amount)} FCFA du ${formatDateShort(r.tx.date)} : le reste dû et le solde du compte seront recalculés.`, confirmLabel: 'Supprimer', danger: true }))) return;
                    if (await d.removeRepayment(r.tx.id)) toast('Remboursement supprimé.');
                  }}>🗑</IconButton>
                </span>
              )} />
            ))}
          </Card>
        )}
        {!d.status.closed && <Button block onClick={() => onRepay(d.status.remaining)}>Ajouter un remboursement</Button>}
        <Button variant="secondary" block onClick={onEdit}>✏️ Corriger le prêt</Button>
        <Button variant="ghost" block onClick={async () => {
          if (!(await confirm({ title: 'Supprimer ?', message: 'Le prêt/emprunt et tous ses mouvements sur tes comptes (sortie, entrée, remboursements) seront supprimés.', confirmLabel: 'Supprimer', danger: true }))) return;
          if (await d.remove()) { onClose(); toast('Supprimé.'); }
        }}>Supprimer</Button>
      </div>
    </Sheet>
  );
}

type Open = { kind: 'create' } | { kind: 'detail'; debt: Debt } | { kind: 'edit'; debt: Debt } | { kind: 'repay'; debt: Debt; remaining: number } | null;

export function DebtList() {
  const d = useDebts();
  const [open, setOpen] = useState<Open>(null);
  const row = ({ debt, status }: (typeof d.open)[number]) => (
    <ListRow key={debt.id} emoji={debt.direction === 'lent' ? '↗️' : '↙️'} title={debt.person} onClick={() => setOpen({ kind: 'detail', debt })}
      sub={`${debt.direction === 'lent' ? 'Prêté' : 'Emprunté'} le ${formatDateShort(debt.date)}${debt.dueDate ? ` · échéance ${formatDateShort(debt.dueDate)}` : ''}`}
      end={<><Money value={status.remaining} />{status.overdue && <div><Badge tone="danger">En retard</Badge></div>}</>} />
  );
  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setOpen({ kind: 'create' })}>+ Nouveau</Button></div>
      <Card className="grid grid-cols-2 gap-2 text-center">
        <div><div className="text-xs text-muted">On me doit</div><div className="font-bold"><Money value={d.summary.owedToMe} colored={d.summary.owedToMe > 0} /></div></div>
        <div><div className="text-xs text-muted">Je dois</div><div className="font-bold"><Money value={-d.summary.iOwe} colored={d.summary.iOwe > 0} /></div></div>
      </Card>
      {d.open.length ? <Card tight>{d.open.map(row)}</Card> : <EmptyState emoji="🤝">Aucun prêt ni emprunt en cours.</EmptyState>}
      <p className="text-sm text-muted">Prêter ou emprunter fait bouger le compte concerné, mais ne compte ni comme une dépense ni comme une entrée.</p>
      {d.settled.length > 0 && (
        <details className="my-2">
          <summary className="min-h-11 cursor-pointer px-1 py-2.5 font-semibold text-muted">Soldés ({d.settled.length})</summary>
          <Card tight>{d.settled.map(row)}</Card>
        </details>
      )}
      {open?.kind === 'create' && <CreateSheet onClose={() => setOpen(null)} />}
      {open?.kind === 'detail' && <DetailSheet debt={open.debt} onClose={() => setOpen(null)} onRepay={(remaining) => setOpen({ kind: 'repay', debt: open.debt, remaining })} onEdit={() => setOpen({ kind: 'edit', debt: open.debt })} />}
      {open?.kind === 'edit' && <EditSheet debt={open.debt} onClose={() => setOpen(null)} />}
      {open?.kind === 'repay' && <RepaymentSheet debt={open.debt} remaining={open.remaining} onClose={() => setOpen(null)} />}
    </>
  );
}
