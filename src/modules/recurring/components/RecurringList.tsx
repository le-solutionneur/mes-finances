import { useState } from 'react';
import { Button, Card, EmptyState, ErrorText, ListRow, Money, Segmented } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { AmountInput, DateInput, Field, SelectInput, TextInput } from '@/shared/components/form';
import { formatDateShort } from '@/shared/lib/dates';
import type { Frequency, RecurringRule } from '@/shared/lib/finance';
import { useRecurringList } from '../hooks/useRecurring';
import { useRuleForm } from '../hooks/useRuleForm';

const TYPES = [{ value: 'expense' as const, label: 'Dépense' }, { value: 'income' as const, label: 'Entrée' }, { value: 'transfer' as const, label: 'Transfert' }];
const FREQS = [{ value: 'monthly', label: 'Tous les mois' }, { value: 'weekly', label: 'Toutes les semaines' }, { value: 'yearly', label: 'Tous les ans' }];

function RuleSheet({ rule, title, onClose }: { rule: RecurringRule | null; title: string; onClose: () => void }) {
  const f = useRuleForm(rule);
  const { toast, confirm } = useOverlay();
  const { form, options } = f;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Segmented options={TYPES} value={form.type} onChange={f.setType} />
        <ErrorText message={f.error} />
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Montant (FCFA)"><AmountInput value={form.amount} onChange={(v) => f.set({ amount: v })} /></Field>
          <Field label="Libellé"><TextInput maxLength={60} placeholder="Ex. Loyer" value={form.note} onChange={(v) => f.set({ note: v })} /></Field>
        </div>
        {form.type === 'transfer' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="De"><SelectInput value={form.accountId} options={options.accounts} onChange={(v) => f.set({ accountId: v })} /></Field>
            <Field label="Vers"><SelectInput value={form.toAccountId} options={options.accounts} onChange={(v) => f.set({ toAccountId: v })} /></Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Compte"><SelectInput value={form.accountId} options={options.accounts} onChange={(v) => f.set({ accountId: v })} /></Field>
            <Field label="Catégorie"><SelectInput value={form.categoryId} options={options.categories} onChange={(v) => f.set({ categoryId: v })} /></Field>
          </div>
        )}
        <Field label="Fréquence"><SelectInput value={form.freq} options={FREQS} onChange={(v) => f.set({ freq: v as Frequency })} /></Field>
        {form.freq === 'monthly' && <Field label="Jour du mois" hint="Si le mois est plus court, le dernier jour du mois est utilisé."><SelectInput value={form.day} options={options.days} onChange={(v) => f.set({ day: Number(v) })} /></Field>}
        {form.freq === 'weekly' && <Field label="Jour"><SelectInput value={form.weekday} options={options.weekdays} onChange={(v) => f.set({ weekday: Number(v) })} /></Field>}
        {form.freq === 'yearly' && (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Jour"><SelectInput value={form.day} options={options.days} onChange={(v) => f.set({ day: Number(v) })} /></Field>
            <Field label="Mois"><SelectInput value={form.month} options={options.months} onChange={(v) => f.set({ month: Number(v) })} /></Field>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="À partir du"><DateInput value={form.startDate} onChange={(v) => f.set({ startDate: v })} /></Field>
          <Field label="Jusqu'au (facultatif)"><DateInput value={form.endDate} onChange={(v) => f.set({ endDate: v })} /></Field>
        </div>
        <p className="text-sm text-muted">À chaque échéance, l'opération t'est proposée sur l'accueil : rien n'est enregistré sans ta confirmation.</p>
        <Button block onClick={async () => { if (await f.save()) { onClose(); toast(rule ? 'Opération récurrente modifiée.' : 'Opération récurrente créée.'); } }}>{rule ? 'Enregistrer' : 'Créer'}</Button>
        {rule && (
          <>
            <Button variant="secondary" block onClick={async () => { if (await f.toggleActive()) { onClose(); toast(rule.active ? 'Mise en pause.' : 'Reprise.'); } }}>{rule.active ? '⏸ Mettre en pause' : '▶ Reprendre'}</Button>
            <Button variant="ghost" block onClick={async () => {
              if (!(await confirm({ title: 'Supprimer cette opération récurrente ?', message: 'Les opérations déjà enregistrées sont conservées.', confirmLabel: 'Supprimer', danger: true }))) return;
              if (await f.remove()) { onClose(); toast('Opération récurrente supprimée.'); }
            }}>Supprimer</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

export function RecurringList() {
  const list = useRecurringList();
  const [edit, setEdit] = useState<{ rule: RecurringRule | null; title: string } | null>(null);
  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setEdit({ rule: null, title: 'Nouvelle opération récurrente' })}>+ Récurrente</Button></div>
      {list.length ? (
        <Card tight>
          {list.map((r) => (
            <ListRow key={r.rule.id} emoji={r.emoji} title={r.label} dim={!r.rule.active} onClick={() => setEdit({ rule: r.rule, title: r.label })}
              sub={`${r.description} · ${r.account} · ${!r.rule.active ? 'en pause' : r.next ? `prochaine : ${formatDateShort(r.next)}` : 'terminée'}`}
              end={<Money value={r.rule.type === 'expense' ? -r.rule.amount : r.rule.amount} signed={r.rule.type !== 'transfer'} colored={r.rule.type !== 'transfer'} />} />
          ))}
        </Card>
      ) : <EmptyState emoji="🔁">Aucune opération récurrente. Ajoute ton loyer, ton salaire ou tes abonnements pour ne plus les ressaisir.</EmptyState>}
      {edit && <RuleSheet rule={edit.rule} title={edit.title} onClose={() => setEdit(null)} />}
    </>
  );
}
