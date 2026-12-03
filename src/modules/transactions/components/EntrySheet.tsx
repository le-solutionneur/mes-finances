import { useEffect } from 'react';
import { AmountDisplay, Button, Chips, EmptyState, ErrorText, Keypad, Segmented, cx } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { AmountInput, DateInput, Group, TextInput } from '@/shared/components/form';
import type { FinanceData } from '@/shared/lib/finance';
import { useSubmit } from '@/shared/hooks/useSubmit';
import { useEntryForm, type EntryOptions } from '../hooks/useEntryForm';

const TYPES = [{ value: 'expense' as const, label: 'Dépense' }, { value: 'income' as const, label: 'Entrée' }, { value: 'transfer' as const, label: 'Transfert' }];

export function EntrySheet({ data, options, onClose }: { data: FinanceData; options: EntryOptions; onClose: () => void }) {
  const e = useEntryForm(data, options);
  const { toast, confirm } = useOverlay();
  const editing = !!e.editing;

  // Guarded until the sheet is gone: a second tap on « Valider » can never save the same operation twice.
  const save = useSubmit(async () => {
    const tx = await e.save();
    if (!tx) return false;
    onClose();
    if (editing) toast('Opération modifiée.', { success: true });
    else toast('Enregistré.', { success: true, actionLabel: 'Annuler', onAction: () => { e.undo(tx.id); } });
    return true;
  });

  // A physical keyboard drives the keypad too (PC).
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((ev.target as HTMLElement)?.tagName)) return;
      if (/^\d$/.test(ev.key)) e.press(ev.key);
      else if (ev.key === 'Backspace') e.press('back');
      else if (ev.key === 'Enter') save();
      else return;
      ev.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!e.accounts.length && !editing) {
    return (
      <Sheet title="Nouvelle opération" onClose={onClose}>
        <EmptyState emoji="👛" action={<a className="press bg-cta inline-flex min-h-[52px] items-center justify-center rounded-2xl px-5 font-bold" href="#/plus/comptes" onClick={onClose}>Créer un compte</a>}>
          Crée d'abord un compte pour saisir des opérations.
        </EmptyState>
      </Sheet>
    );
  }

  const { form } = e;
  return (
    <Sheet title={editing ? "Modifier l'opération" : 'Nouvelle opération'} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {!(editing && form.type === 'transfer') && <Segmented options={editing ? TYPES.slice(0, 2) : TYPES} value={form.type} onChange={e.setType} />}
        <AmountDisplay amount={form.amount} />
        <ErrorText message={e.error} />
        {form.type === 'transfer' ? (
          <>
            <Group label="De"><Chips line options={e.accounts} value={form.accountId} onChange={(id) => e.set({ accountId: id })} /></Group>
            <Group label="Vers"><Chips line options={e.accounts} value={form.toAccountId} onChange={(id) => e.set({ toAccountId: id })} /></Group>
            <Group label="Frais (facultatif)" hint="Ex. frais de retrait Mobile Money, comptés en dépense « Frais ».">
              <AmountInput value={form.fee} onChange={(v) => e.set({ fee: v })} />
            </Group>
          </>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2">
              {e.categories.list.map((c) => (
                <button key={c.id} type="button" aria-pressed={c.id === form.categoryId} onClick={() => e.set({ categoryId: c.id })}
                  className={cx('press flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-[18px] px-0.5 py-1.5 transition-colors',
                    c.id === form.categoryId ? 'bg-ink text-bg' : 'bg-surface-2')}>
                  <span aria-hidden="true" className="text-[22px] leading-none">{c.emoji}</span>
                  <span className={cx('line-clamp-2 text-center text-[11px] leading-tight', c.id === form.categoryId ? 'font-bold' : 'font-semibold text-muted')}>{c.name}</span>
                </button>
              ))}
              {e.categories.more && (
                <button type="button" onClick={e.toggleAll} className="press flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-[18px] bg-surface-2">
                  <span aria-hidden="true" className="text-[22px] leading-none">{e.showAll ? '▴' : '⋯'}</span>
                  <span className="text-[11px] font-semibold text-muted">{e.showAll ? 'Moins' : 'Toutes'}</span>
                </button>
              )}
            </div>
            <Chips line options={e.accounts} value={form.accountId} onChange={(id) => e.set({ accountId: id })} />
          </>
        )}
        <Chips line value={e.dateChoice as string}
          options={[{ value: 'today', label: "Aujourd'hui" }, { value: 'yesterday', label: 'Hier' }, { value: 'other', label: 'Autre date' }, { value: 'note', label: e.showNote ? '📝 Note ✓' : '📝 Note' }]}
          onChange={(v) => (v === 'note' ? e.toggleNote() : e.pickDate(v as 'today' | 'yesterday' | 'other'))} />
        {e.dateChoice === 'other' && <DateInput aria-label="Date de l'opération" value={form.date} max={e.today} onChange={(v) => v && e.set({ date: v })} />}
        {e.showNote && <TextInput autoFocus placeholder="Note (facultatif)" maxLength={120} value={form.note} onChange={(v) => e.set({ note: v })} />}
        <Keypad onPress={e.press} onSubmit={save} />
        {editing && (
          <Button variant="ghost" block onClick={async () => {
            const ok = await confirm({ title: "Supprimer l'opération ?", message: e.editing?.linkedId ? 'Les frais liés à ce transfert seront supprimés aussi.' : 'Cette action est définitive.', confirmLabel: 'Supprimer', danger: true });
            if (ok && (await e.remove())) { onClose(); toast('Opération supprimée.'); }
          }}>Supprimer</Button>
        )}
      </div>
    </Sheet>
  );
}
