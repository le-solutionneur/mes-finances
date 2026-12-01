// Page structure: header, month navigation, bottom tab bar.
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { addMonths, formatMonthFr } from '@/shared/lib/dates';

export function Page({ children }: { children: ReactNode }) {
  return <main className="pt-safe mx-auto max-w-[640px] px-4 pb-[calc(92px+env(safe-area-inset-bottom))]">{children}</main>;
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {back && <Link to={back} aria-label="Retour" className="-ml-2 grid min-h-11 min-w-11 place-items-center rounded-xl text-2xl">‹</Link>}
      <h1 className="flex-1 text-2xl font-bold tracking-tight">{title}</h1>
      {action}
    </div>
  );
}

export function MonthNav({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <button type="button" aria-label="Mois précédent" onClick={() => onChange(addMonths(ym, -1))} className="min-h-11 min-w-11 rounded-xl text-xl">‹</button>
      <span className="font-bold capitalize">{formatMonthFr(ym)}</span>
      <button type="button" aria-label="Mois suivant" onClick={() => onChange(addMonths(ym, 1))} className="min-h-11 min-w-11 rounded-xl text-xl">›</button>
    </div>
  );
}

const TABS = [
  { to: '/', label: 'Accueil', icon: '🏠', exact: true },
  { to: '/operations', label: 'Opérations', icon: '📋' },
  null,
  { to: '/stats', label: 'Statistiques', icon: '📊' },
  { to: '/plus', label: 'Plus', icon: '☰' },
] as const;

export function TabBar({ onAdd }: { onAdd: () => void }) {
  return (
    <nav aria-label="Navigation principale" className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface">
      <div className="mx-auto grid h-16 max-w-[640px] grid-cols-5 items-center">
        {TABS.map((t) => (t ? (
          <Link key={t.to} to={t.to} activeOptions={{ exact: 'exact' in t }}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[11px] text-muted [&.active]:font-bold [&.active]:text-primary">
            <span aria-hidden="true" className="text-[21px] leading-none">{t.icon}</span>{t.label}
          </Link>
        ) : (
          <div key="add" className="flex justify-center">
            <button type="button" aria-label="Nouvelle opération" onClick={onAdd}
              className="h-14 w-14 -translate-y-2.5 rounded-full bg-primary text-3xl leading-none text-on-primary shadow-lg">+</button>
          </div>
        )))}
      </div>
    </nav>
  );
}
