import { useState } from 'react';
import { AmountDisplay, Badge, Banner, Button, Card, EmptyState, ErrorText, IconButton, Keypad, ListRow, Money, ProgressBar } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { AmountInput, DateInput, Field, TextInput } from '@/shared/components/form';
import { formatAmount } from '@/shared/lib/money';
import type { Direction, Goal } from '@/shared/lib/finance';
import { useGoalForm, useGoalMove, useGoals } from '../hooks/useGoals';

function GoalSheet({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const f = useGoalForm(goal);
  const { toast, confirm } = useOverlay();
  return (
    <Sheet title={goal ? goal.name : 'Nouvel objectif'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <ErrorText message={f.error} />
        <div className="flex items-end gap-2.5">
          <div className="w-20"><Field label="Emoji"><TextInput className="text-center text-[22px]" maxLength={8} placeholder="🎯" value={f.form.emoji} onChange={(v) => f.set({ emoji: v })} /></Field></div>
          <div className="flex-1"><Field label="Nom"><TextInput maxLength={40} placeholder="Ex. Moto, rentrée scolaire" value={f.form.name} onChange={(v) => f.set({ name: v })} /></Field></div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Montant visé (FCFA)"><AmountInput value={f.form.target} onChange={(v) => f.set({ target: v })} /></Field>
          <Field label="Échéance (facultatif)"><DateInput value={f.form.deadline} onChange={(v) => f.set({ deadline: v })} /></Field>
        </div>
        <Button block onClick={async () => { if (await f.save()) { onClose(); toast(goal ? 'Objectif modifié.' : 'Objectif créé.'); } }}>{goal ? 'Enregistrer' : "Créer l'objectif"}</Button>
        {goal && <Button variant="ghost" block onClick={async () => {
          if (!(await confirm({ title: "Clôturer l'objectif ?", message: "L'enveloppe est libérée (l'argent redevient disponible) et l'objectif est archivé.", confirmLabel: 'Clôturer' }))) return;
          if (await f.close()) { onClose(); toast('Objectif clôturé.'); }
        }}>Clôturer l'objectif</Button>}
      </div>
    </Sheet>
  );
}

function MoveSheet({ goal, direction, onClose }: { goal: Goal; direction: Direction; onClose: () => void }) {
  const m = useGoalMove(goal.id, direction);
  const { toast } = useOverlay();
  const save = async () => { if (await m.save()) { onClose(); toast(direction === 'in' ? 'Montant mis de côté.' : 'Montant retiré.'); } };
  return (
    <Sheet title={`${goal.emoji ?? '🎯'} ${direction === 'in' ? 'Mettre de côté' : 'Retirer'}`} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        <AmountDisplay amount={m.amount} />
        <ErrorText message={m.error} />
        <div className="grid grid-cols-2 gap-2.5">
          <DateInput aria-label="Date" value={m.date} max={m.today} onChange={m.setDate} />
          <TextInput placeholder="Note" maxLength={60} value={m.note} onChange={m.setNote} />
        </div>
        <Keypad onPress={m.press} onSubmit={save} />
      </div>
    </Sheet>
  );
}

export function GoalList() {
  const g = useGoals();
  const [edit, setEdit] = useState<Goal | null | undefined>(undefined);
  const [move, setMove] = useState<{ goal: Goal; direction: Direction } | null>(null);
  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setEdit(null)}>+ Objectif</Button></div>
      {g.active.length > 0 && <Banner icon="🐷">Mis de côté : <Money value={g.reserved} />. Cet argent reste sur tes comptes, il est seulement réservé.</Banner>}
      {!g.active.length && <EmptyState emoji="🐷">Aucun objectif. Crée-en un pour mettre de l'argent de côté pour un projet.</EmptyState>}
      {g.active.map(({ goal, progress: p, plan }) => (
        <Card key={goal.id} className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="text-[26px]">{goal.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">{goal.name}</div>
              <div className="text-sm text-muted">{formatAmount(p.saved)} / {formatAmount(goal.target)} FCFA</div>
            </div>
            {p.achieved ? <Badge tone="ok">Atteint</Badge> : p.overdue ? <Badge tone="danger">En retard</Badge> : <Badge>{Math.round(p.ratio * 100)} %</Badge>}
            <IconButton label={`Modifier ${goal.name}`} className="text-base" onClick={() => setEdit(goal)}>✏️</IconButton>
          </div>
          <ProgressBar ratio={p.ratio} />
          <div className="text-sm text-muted">{p.achieved ? plan : <>Reste <Money value={p.remaining} /> · {plan}</>}</div>
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" disabled={p.saved <= 0} onClick={() => setMove({ goal, direction: 'out' })}>Retirer</Button>
            <Button className="flex-1" onClick={() => setMove({ goal, direction: 'in' })}>Mettre de côté</Button>
          </div>
        </Card>
      ))}
      {g.archived.length > 0 && (
        <details className="my-2">
          <summary className="min-h-11 cursor-pointer px-1 py-2.5 font-semibold text-muted">Objectifs clôturés ({g.archived.length})</summary>
          <Card tight>{g.archived.map((x) => <ListRow key={x.id} emoji={x.emoji} title={x.name} sub={`${formatAmount(x.target)} FCFA visés`} />)}</Card>
        </details>
      )}
      {edit !== undefined && <GoalSheet goal={edit} onClose={() => setEdit(undefined)} />}
      {move && <MoveSheet goal={move.goal} direction={move.direction} onClose={() => setMove(null)} />}
    </>
  );
}
