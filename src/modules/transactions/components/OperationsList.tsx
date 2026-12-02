import { Card, EmptyState, ListRow, Money } from '@/shared/components/ui';
import { MonthNav } from '@/shared/components/layout';
import { SelectInput } from '@/shared/components/form';
import { formatDateFr } from '@/shared/lib/dates';
import type { TxType } from '@/shared/lib/finance';
import { useOperations } from '../hooks/useOperations';
import { useEntrySheet } from '../hooks/useEntrySheet';
import { Kpis } from './MonthSummary';

export function OperationsList() {
  const o = useOperations();
  const open = useEntrySheet();
  return (
    <>
      <MonthNav ym={o.filters.ym} onChange={(ym) => o.setFilters({ ym })} />
      <div className="mb-3.5 flex flex-col gap-2.5">
        <input type="search" aria-label="Rechercher" placeholder="Rechercher dans les notes" value={o.filters.query}
          onChange={(e) => o.setFilters({ query: e.target.value })}
          className="min-h-[52px] w-full rounded-2xl border border-line bg-surface px-4 text-base font-semibold" />
        <div className="grid grid-cols-2 gap-2.5">
          <SelectInput label="Compte" value={o.filters.accountId} options={o.options.accounts} onChange={(v) => o.setFilters({ accountId: v })} />
          <SelectInput label="Type" value={o.filters.type} options={o.options.types} onChange={(v) => o.setFilters({ type: v as TxType | '' })} />
        </div>
        <SelectInput label="Catégorie" value={o.filters.categoryId} options={o.options.categories} onChange={(v) => o.setFilters({ categoryId: v })} />
      </div>
      <Card><Kpis {...o.totals} /></Card>
      {!o.days.length && <EmptyState emoji="🗒️">{o.filtered ? 'Aucune opération ne correspond à ces filtres.' : 'Aucune opération ce mois-ci.'}</EmptyState>}
      {o.days.map((d) => (
        <section key={d.date}>
          <div className="flex items-baseline justify-between px-1.5 pt-4 pb-2 text-[12px] font-bold tracking-[0.06em] text-muted uppercase">
            <span>{formatDateFr(d.date)}</span><Money value={d.total} signed className="tracking-normal normal-case" />
          </div>
          <Card tight>
            {d.rows.map((r) => (
              <ListRow key={r.tx.id} emoji={r.emoji} title={r.title} sub={r.sub} onClick={() => open({ tx: r.tx })}
                end={<Money value={r.amount} signed={r.colored} colored={r.colored} />} />
            ))}
          </Card>
        </section>
      ))}
    </>
  );
}
