import { Card, EmptyState, SectionTitle } from '@/shared/components/ui';
import { MonthNav } from '@/shared/components/layout';
import { formatMonthFr } from '@/shared/lib/dates';
import { useStats } from '../hooks/useStats';
import { GroupedBars, HBars, LineChart } from './charts';

export function StatsPanels() {
  const s = useStats();
  return (
    <>
      <MonthNav ym={s.ym} onChange={s.setYm} />
      <Card>
        <SectionTitle>Dépenses par catégorie</SectionTitle>
        {s.byCategory.length ? <HBars items={s.byCategory} /> : <EmptyState emoji="📭">Aucune dépense en {formatMonthFr(s.ym)}.</EmptyState>}
      </Card>
      <Card>
        <SectionTitle>{s.months > 1 ? `Entrées et dépenses — ${s.months} mois` : 'Entrées et dépenses'}</SectionTitle>
        {s.flows ? <GroupedBars key={s.ym} series={s.flows} aLabel="Entrées" bLabel="Dépenses" /> : <EmptyState emoji="📊">Pas encore assez de données.</EmptyState>}
      </Card>
      <Card>
        <SectionTitle>{s.months > 1 ? `Solde total — ${s.months} mois` : 'Solde total'}</SectionTitle>
        {s.months > 1 ? <LineChart key={s.ym} points={s.balance} name="Solde total" /> : <EmptyState emoji="📈">L'évolution apparaîtra dès le deuxième mois de suivi.</EmptyState>}
      </Card>
    </>
  );
}
