import { Card, Money, SectionTitle, cx } from '@/shared/components/ui';
import { IconDown, IconUp } from '@/shared/components/ui/icons';
import { formatMonthFr } from '@/shared/lib/dates';
import { useMonthTotals } from '../hooks/useSummary';

export function Kpis({ income, expense, net }: { income: number; expense: number; net: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="rounded-[18px] bg-surface-2 px-3.5 py-3">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
          <span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-ok-soft text-income"><IconDown size={12} /></span>Entrées
        </div>
        <div className="mt-1 font-display text-[18px] font-bold tracking-tight"><Money value={income} /></div>
      </div>
      <div className="rounded-[18px] bg-surface-2 px-3.5 py-3">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
          <span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-danger-soft text-expense"><IconUp size={12} /></span>Dépenses
        </div>
        <div className="mt-1 font-display text-[18px] font-bold tracking-tight"><Money value={expense} /></div>
      </div>
      <div className="col-span-2 flex items-center justify-between rounded-[18px] border border-line px-3.5 py-2.5">
        <span className="text-[13px] font-bold text-muted">Différence</span>
        <span className={cx('font-display text-[17px] font-bold', net > 0 && 'text-income', net < 0 && 'text-expense')}><Money value={net} signed /></span>
      </div>
    </div>
  );
}

export function MonthSummary() {
  const m = useMonthTotals();
  return (
    <Card>
      <SectionTitle>{`Ce mois-ci · ${formatMonthFr(m.ym)}`}</SectionTitle>
      <Kpis income={m.income} expense={m.expense} net={m.net} />
    </Card>
  );
}
