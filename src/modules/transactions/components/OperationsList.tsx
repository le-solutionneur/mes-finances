import { useState } from 'react';
import { Card, EmptyState, ErrorText, ListRow, Money, SwipeRow, cx } from '@/shared/components/ui';
import { IconClose, IconEdit, IconSearch, IconTrash } from '@/shared/components/ui/icons';
import { useOverlay } from '@/shared/components/ui/overlays';
import { MonthNav } from '@/shared/components/layout';
import { FilterPill } from '@/shared/components/form';
import { formatDateFr } from '@/shared/lib/dates';
import type { TxType } from '@/shared/lib/finance';
import { useOperations, type RowView } from '../hooks/useOperations';
import { useEntrySheet } from '../hooks/useEntrySheet';
import { Kpis } from './MonthSummary';

export function OperationsList() {
  const o = useOperations();
  const open = useEntrySheet();
  const { toast } = useOverlay();
  const [searching, setSearching] = useState(false);
  const showSearch = searching || !!o.filters.query;

  const remove = async (r: RowView) => {
    const undo = await o.remove(r.tx);
    if (undo) toast('Opération supprimée.', { actionLabel: 'Annuler', onAction: undo });
  };
  const row = (r: RowView) => <ListRow emoji={r.emoji} accent={r.color} title={r.title} sub={r.sub} onClick={() => open({ tx: r.tx })}
    end={<Money value={r.amount} signed={r.colored} colored={r.colored} />} />;

  return (
    <>
      <MonthNav ym={o.filters.ym} onChange={(ym) => o.setFilters({ ym })} />
      <div className="-mx-4 mb-3 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
        <button type="button" aria-label="Rechercher" aria-pressed={showSearch} onClick={() => { if (showSearch) o.setFilters({ query: '' }); setSearching(!showSearch); }}
          className={cx('press grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors', showSearch ? 'border-ink bg-ink text-bg' : 'border-line bg-surface')}>
          {showSearch ? <IconClose size={17} /> : <IconSearch size={18} />}
        </button>
        <FilterPill label="Compte" value={o.filters.accountId} options={o.options.accounts} onChange={(v) => o.setFilters({ accountId: v })} />
        <FilterPill label="Type" value={o.filters.type} options={o.options.types} onChange={(v) => o.setFilters({ type: v as TxType | '' })} />
        <FilterPill label="Catégorie" value={o.filters.categoryId} options={o.options.categories} onChange={(v) => o.setFilters({ categoryId: v })} />
        {o.filtered && (
          <button type="button" onClick={() => { o.clearFilters(); setSearching(false); }} className="press min-h-10 shrink-0 rounded-full px-3 text-[14px] font-bold text-primary">Tout effacer</button>
        )}
      </div>
      {showSearch && (
        <div className="animate-rise relative mb-3">
          <IconSearch size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input type="search" aria-label="Rechercher dans les notes" placeholder="Rechercher dans les notes" value={o.filters.query} autoFocus
            onChange={(e) => o.setFilters({ query: e.target.value })}
            className="min-h-[50px] w-full rounded-2xl border border-line bg-surface pr-4 pl-11 text-base font-semibold" />
        </div>
      )}
      <ErrorText message={o.error} />
      <Card><Kpis {...o.totals} /></Card>
      {!o.days.length && <EmptyState emoji="🗒️">{o.filtered ? 'Aucune opération ne correspond à ces filtres.' : 'Aucune opération ce mois-ci.'}</EmptyState>}
      {o.days.map((d) => (
        <section key={d.date}>
          <div className="flex items-baseline justify-between px-1.5 pt-4 pb-2 text-[12px] font-bold tracking-[0.06em] text-muted uppercase">
            <span>{formatDateFr(d.date)}</span><Money value={d.total} signed className="tracking-normal normal-case" />
          </div>
          <Card tight className="overflow-hidden">
            {d.rows.map((r) => (r.swipable ? (
              <SwipeRow key={r.tx.id} actions={[
                { label: 'Modifier', icon: <IconEdit size={19} />, tone: 'neutral', onAction: () => open({ tx: r.tx }) },
                { label: 'Supprimer', icon: <IconTrash size={19} />, tone: 'danger', onAction: () => { void remove(r); } },
              ]}>{row(r)}</SwipeRow>
            ) : <div key={r.tx.id} className="border-b border-line last:border-b-0 [&>*]:border-b-0">{row(r)}</div>))}
          </Card>
        </section>
      ))}
    </>
  );
}
