import { useState } from 'react';
import { AmountDisplay, Badge, Banner, Button, Card, EmptyState, ErrorText, Keypad, ListRow, Money, ProgressBar } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { MonthNav } from '@/shared/components/layout';
import { formatMonthFr } from '@/shared/lib/dates';
import { formatAmount } from '@/shared/lib/money';
import type { Category } from '@/shared/lib/finance';
import { useBudgetForm, useBudgets } from '../hooks/useBudgets';

function BudgetSheet({ category, ym, current, onClose }: { category: Category; ym: string; current: number; onClose: () => void }) {
  const f = useBudgetForm(category.id, ym, current);
  const { toast } = useOverlay();
  const done = async (value?: number) => { if (await f.save(value)) { onClose(); toast(value === 0 ? 'Budget retiré.' : 'Budget enregistré.'); } };
  return (
    <Sheet title={`${category.emoji} ${category.name}`} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        <p className="text-sm text-muted">S'applique à partir de {formatMonthFr(ym)} et pour les mois suivants.</p>
        <AmountDisplay amount={f.amount} suffix="FCFA / mois" />
        <ErrorText message={f.error} />
        <Keypad onPress={f.press} onSubmit={() => done()} />
        {current > 0 && <Button variant="ghost" block onClick={() => done(0)}>Retirer ce budget</Button>}
      </div>
    </Sheet>
  );
}

const TONE = { ok: 'ok', warn: 'warn', over: 'danger' } as const;

export function BudgetList() {
  const b = useBudgets();
  const [edit, setEdit] = useState<{ category: Category; current: number } | null>(null);
  return (
    <>
      <MonthNav ym={b.ym} onChange={b.setYm} />
      {!b.editable && <Banner>Les budgets des mois passés ne sont plus modifiables.</Banner>}
      {b.lines.length > 0 && (
        <Card className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="text-xs text-muted">Budget</div><div className="font-bold"><Money value={b.totals.budget} /></div></div>
            <div><div className="text-xs text-muted">Dépensé</div><div className="font-bold"><Money value={b.totals.spent} /></div></div>
            <div><div className="text-xs text-muted">Reste</div><div className="font-bold"><Money value={b.totals.budget - b.totals.spent} colored={b.totals.budget < b.totals.spent} /></div></div>
          </div>
          <ProgressBar ratio={b.totals.ratio} level={b.totals.level} marker={b.isCurrent ? b.totals.pace : undefined} />
          {b.isCurrent && <p className="text-sm text-muted">Le petit trait indique la part du mois déjà écoulée : si la barre le dépasse, tu dépenses plus vite que prévu.</p>}
        </Card>
      )}
      {b.lines.length ? (
        <Card tight>
          {b.lines.map((l) => (
            <button key={l.categoryId} type="button" disabled={!b.editable} onClick={() => setEdit({ category: l.category, current: l.current })}
              className="flex w-full flex-col gap-2 border-b border-line px-4 py-3 text-left last:border-b-0">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-[15px] bg-surface-2 text-xl">{l.category.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{l.category.name}</span>
                  <span className="block text-[13px] text-muted">{formatAmount(l.spent)} / {formatAmount(l.budget)} FCFA · reste <Money value={l.remaining} colored={l.remaining < 0} /></span>
                </span>
                <Badge tone={TONE[l.level]}>{Math.round(l.ratio * 100)} %</Badge>
              </div>
              <div className="pl-[52px]"><ProgressBar ratio={l.ratio} level={l.level} marker={b.isCurrent ? l.pace : undefined} /></div>
            </button>
          ))}
        </Card>
      ) : <EmptyState emoji="🎯">Aucun budget pour ce mois. Choisis une catégorie ci-dessous pour fixer un plafond.</EmptyState>}
      {b.others.length > 0 && (
        <>
          <h3 className="mx-1 mt-4 mb-2 text-[15px] font-semibold uppercase text-muted">Sans budget</h3>
          <Card tight>
            {b.others.map((c) => <ListRow key={c.id} emoji={c.emoji} title={c.name} end={b.editable && <Button variant="secondary" onClick={() => setEdit({ category: c, current: 0 })}>Définir</Button>} />)}
          </Card>
        </>
      )}
      {edit && <BudgetSheet category={edit.category} ym={b.ym} current={edit.current} onClose={() => setEdit(null)} />}
    </>
  );
}
