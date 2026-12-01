import { useState } from 'react';
import { Button, Card, EmptyState, ErrorText, IconButton, ListRow, Money } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { AmountInput, ColorPicker, DateInput, Field, SelectInput, TextInput } from '@/shared/components/form';
import { formatDateShort } from '@/shared/lib/dates';
import type { Account } from '@/shared/lib/finance';
import { ACCOUNT_COLORS, ACCOUNT_TYPES } from '../lib/defaults';
import { useAccountsOverview } from '../hooks/useAccountsOverview';
import { useAccountForm, useAdjustForm, useUnarchiveAccount } from '../hooks/useAccountForms';

export function AccountSheet({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const f = useAccountForm(account);
  const { toast } = useOverlay();
  return (
    <Sheet title={account ? account.name : 'Nouveau compte'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <ErrorText message={f.error} />
        <Field label="Nom"><TextInput value={f.form.name} maxLength={40} placeholder="Ex. MTN MoMo" onChange={(v) => f.set({ name: v })} /></Field>
        <Field label="Type"><SelectInput value={f.form.type} options={ACCOUNT_TYPES.map((t) => ({ value: t.value, label: `${t.emoji} ${t.label}` }))} onChange={(v) => f.set({ type: v as Account['type'] })} /></Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Solde de départ"><AmountInput allowNegative value={f.form.balance} onChange={(v) => f.set({ balance: v })} /></Field>
          <Field label="Au"><DateInput value={f.form.startDate} max={f.today} onChange={(v) => f.set({ startDate: v })} /></Field>
        </div>
        <Field label="Couleur"><ColorPicker colors={ACCOUNT_COLORS} value={f.form.color} onChange={(c) => f.set({ color: c })} /></Field>
        <Button block onClick={async () => { if (await f.save()) { onClose(); toast(account ? 'Compte modifié.' : 'Compte créé.'); } }}>{account ? 'Enregistrer' : 'Créer le compte'}</Button>
        {account && (
          <>
            <div className="flex gap-2.5">
              <Button variant="secondary" className="flex-1" onClick={() => f.move(-1)}>↑ Monter</Button>
              <Button variant="secondary" className="flex-1" onClick={() => f.move(1)}>↓ Descendre</Button>
            </div>
            <Button variant="ghost" block onClick={async () => { if (await f.archive()) { onClose(); toast('Compte archivé.'); } }}>Archiver le compte</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

function AdjustSheet({ account, current, onClose }: { account: Account; current: number; onClose: () => void }) {
  const a = useAdjustForm(account.id, current);
  const { toast } = useOverlay();
  return (
    <Sheet title={`Corriger « ${account.name} »`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p>Solde calculé : <Money value={current} /></p>
        <ErrorText message={a.error} />
        <Field label="Solde réel"><AmountInput allowNegative value={a.real} onChange={a.setReal} /></Field>
        <p className="text-muted">{a.gapText}</p>
        <Button block onClick={async () => { const r = await a.submit(); if (r) { onClose(); toast(r.changed ? 'Solde corrigé.' : 'Le solde était déjà juste.'); } }}>Corriger</Button>
      </div>
    </Sheet>
  );
}

export function AccountList() {
  const o = useAccountsOverview();
  const unarchive = useUnarchiveAccount();
  const [edit, setEdit] = useState<Account | null | undefined>(undefined);
  const [adjust, setAdjust] = useState<(Account & { balance: number }) | null>(null);
  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setEdit(null)}>+ Compte</Button></div>
      {o.active.length ? (
        <Card tight>
          {o.active.map((a) => (
            <ListRow key={a.id} emoji={a.typeInfo.emoji} accent={a.color} title={a.name} sub={`${a.typeInfo.label} · suivi depuis le ${formatDateShort(a.startDate)}`}
              end={(
                <div>
                  <Money value={a.balance} colored={a.balance < 0} />
                  <div className="flex justify-end gap-1">
                    <IconButton label={`Corriger le solde de ${a.name}`} className="text-base" onClick={() => setAdjust(a)}>⚖️</IconButton>
                    <IconButton label={`Modifier ${a.name}`} className="text-base" onClick={() => setEdit(a)}>✏️</IconButton>
                  </div>
                </div>
              )} />
          ))}
        </Card>
      ) : <EmptyState emoji="👛">Aucun compte actif.</EmptyState>}
      <p className="text-sm text-muted">⚖️ Corriger le solde : indique ce que tu as réellement, l'écart est enregistré automatiquement.</p>
      {o.archived.length > 0 && (
        <details className="my-2">
          <summary className="min-h-11 cursor-pointer px-1 py-2.5 font-semibold text-muted">Comptes archivés ({o.archived.length})</summary>
          <Card tight>{o.archived.map((a) => <ListRow key={a.id} emoji={a.typeInfo.emoji} title={a.name} end={<Button variant="secondary" onClick={() => unarchive(a.id)}>Réactiver</Button>} />)}</Card>
        </details>
      )}
      {edit !== undefined && <AccountSheet account={edit} onClose={() => setEdit(undefined)} />}
      {adjust && <AdjustSheet account={adjust} current={adjust.balance} onClose={() => setAdjust(null)} />}
    </>
  );
}
