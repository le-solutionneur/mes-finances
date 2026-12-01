import { Card, Money, SectionTitle } from '@/shared/components/ui';
import { formatMonthFr } from '@/shared/lib/dates';
import { useMonthTotals } from '../hooks/useSummary';

export function Kpis({ income, expense, net }: { income: number; expense: number; net: number }) {
  const cell = (label: string, value: number, signed?: boolean) => (
    <div><div className="text-xs text-muted">{label}</div><div className="text-[15px] font-bold"><Money value={value} colored signed={signed} /></div></div>
  );
  return <div className="grid grid-cols-3 gap-2 text-center">{cell('Entrées', income)}{cell('Dépenses', -expense)}{cell('Différence', net, true)}</div>;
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
