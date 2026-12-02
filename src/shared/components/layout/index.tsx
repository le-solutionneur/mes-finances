// Page structure: header, month navigation, bottom tab bar.
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { addMonths, formatMonthFr } from '@/shared/lib/dates';
import { IconBack, IconChart, IconChevron, IconGrid, IconHome, IconList, IconPlus } from '@/shared/components/ui/icons';

export function Page({ children }: { children: ReactNode }) {
  return <main className="pt-safe mx-auto max-w-[640px] px-4 pb-[calc(116px+env(safe-area-inset-bottom))]">{children}</main>;
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex min-h-12 items-center gap-2.5">
      {back && <Link to={back} aria-label="Retour" className="press grid h-11 w-11 place-items-center rounded-2xl border border-line bg-surface"><IconBack size={20} /></Link>}
      <h1 className="flex-1 font-display text-[30px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
      {action}
    </div>
  );
}

export function MonthNav({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-full border border-line bg-surface p-1">
      <button type="button" aria-label="Mois précédent" onClick={() => onChange(addMonths(ym, -1))} className="press grid h-10 w-10 place-items-center rounded-full bg-surface-2"><IconBack size={18} /></button>
      <span className="font-display text-[17px] font-bold capitalize">{formatMonthFr(ym)}</span>
      <button type="button" aria-label="Mois suivant" onClick={() => onChange(addMonths(ym, 1))} className="press grid h-10 w-10 place-items-center rounded-full bg-surface-2"><IconChevron size={18} /></button>
    </div>
  );
}

const TABS = [
  { to: '/', label: 'Accueil', Icon: IconHome, exact: true },
  { to: '/operations', label: 'Opérations', Icon: IconList },
  null,
  { to: '/stats', label: 'Stats', Icon: IconChart },
  { to: '/plus', label: 'Plus', Icon: IconGrid },
] as const;

// Floating glass bar; the « + » sits in the middle as the one bright action.
export function TabBar({ onAdd }: { onAdd: () => void }) {
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
      <div className="glass mx-auto grid h-[68px] max-w-[560px] grid-cols-5 items-center rounded-[26px] border border-line px-1 shadow-[0_16px_40px_-18px_rgba(0,0,0,0.45)]">
        {TABS.map((t) => (t ? (
          <Link key={t.to} to={t.to} activeOptions={{ exact: 'exact' in t }}
            className="group flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted [&.active]:text-ink">
            <t.Icon size={23} />
            <span className="relative">{t.label}<span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 hidden h-1 w-1 -translate-x-1/2 rounded-full bg-primary group-[.active]:block" /></span>
          </Link>
        ) : (
          <div key="add" className="flex justify-center">
            <button type="button" aria-label="Nouvelle opération" onClick={onAdd}
              className="press bg-cta grid h-[54px] w-[54px] place-items-center rounded-[19px]"><IconPlus size={26} /></button>
          </div>
        )))}
      </div>
    </nav>
  );
}
