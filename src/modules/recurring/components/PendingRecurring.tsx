import { useState } from 'react';
import { AmountDisplay, Button, Card, ErrorText, Keypad, Money, SectionTitle } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { useAction } from '@/shared/hooks/useAction';
import { formatDateFr, formatDateShort } from '@/shared/lib/dates';
import { keypadPress } from '@/shared/lib/money';
import type { RecurringRule } from '@/shared/lib/finance';
import { confirmOccurrence, skipOccurrence } from '../lib/commands';
import { usePendingRecurring } from '../hooks/useRecurring';

function ConfirmSheet({ rule, label, date, onClose }: { rule: RecurringRule; label: string; date: string; onClose: () => void }) {
  const [amount, setAmount] = useState(String(rule.amount));
  const confirm = useAction(confirmOccurrence);
  const { toast } = useOverlay();
  const save = async () => {
    if ((await confirm.run({ ruleId: rule.id, date, amount: Number(amount || 0) })).ok) {
      onClose();
      toast('Opération enregistrée.');
    }
  };
  return (
    <Sheet title={label} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        <p className="text-muted">Échéance du {formatDateFr(date)}. Ajuste le montant si besoin.</p>
        <AmountDisplay amount={amount} />
        <ErrorText message={confirm.error} />
        <Keypad onPress={(k) => setAmount((a) => keypadPress(a, k))} onSubmit={save} />
      </div>
    </Sheet>
  );
}

const others = (count: number) => (count > 1 ? ` · + ${count - 1} autre${count > 2 ? 's' : ''} échéance${count > 2 ? 's' : ''}` : '');

export function PendingRecurring() {
  const pending = usePendingRecurring();
  const skip = useAction(skipOccurrence);
  const [open, setOpen] = useState<(typeof pending)[number] | null>(null);
  if (!pending.length) return null;
  return (
    <Card>
      <SectionTitle>À confirmer</SectionTitle>
      <ErrorText message={skip.error} />
      {pending.map((p) => (
        <div key={p.ruleId} className="flex flex-col gap-2 py-1.5">
          <div className="flex justify-between gap-2">
            <div>
              <div className="font-semibold">{p.label}</div>
              <div className="text-sm text-muted">{formatDateShort(p.date)}{others(p.count)}</div>
            </div>
            <Money value={p.signed} signed={p.rule.type !== 'transfer'} colored={p.rule.type !== 'transfer'} />
          </div>
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => skip.run({ ruleId: p.ruleId, date: p.date })}>Ignorer</Button>
            <Button className="flex-1" onClick={() => setOpen(p)}>Confirmer</Button>
          </div>
        </div>
      ))}
      {open && <ConfirmSheet rule={open.rule} label={open.label} date={open.date} onClose={() => setOpen(null)} />}
    </Card>
  );
}
