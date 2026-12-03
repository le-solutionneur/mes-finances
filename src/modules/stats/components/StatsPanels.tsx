import { BigAmount, Card, EmptyState, SectionTitle } from '@/shared/components/ui';
import { MonthNav } from '@/shared/components/layout';
import { formatMonthFr } from '@/shared/lib/dates';
import { useStats } from '../hooks/useStats';
import { GroupedBars, HBars, LineChart } from './charts';

export function StatsPanels() {
  const s = useStats();
  return (
    <>
      <MonthNav ym={s.ym} onChange={s.setYm} />
      <section className="hero-card animate-rise mb-3.5 rounded-[28px] px-5 py-5">
        <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-white/60">Dépensé en {formatMonthFr(s.ym)}</div>
        <div className="mt-2 text-[38px] leading-none"><BigAmount value={s.spent} /></div>
        <div className="mt-2.5 text-[13px] font-semibold text-white/60">
          {s.byCategory.length ? `${s.byCategory.length} catégorie${s.byCategory.length > 1 ? 's' : ''} · la première : ${s.byCategory[0].name}` : 'Aucune dépense ce mois-ci'}
        </div>
      </section>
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
