import { Link } from '@tanstack/react-router';
import { BigAmount, Money } from '@/shared/components/ui';
import { useAccountsOverview } from '../hooks/useAccountsOverview';

// The « black card »: total balance, dark in both themes.
export function BalanceHero() {
  const o = useAccountsOverview();
  return (
    <section className="hero-card animate-rise mb-3.5 rounded-[30px] px-5 pt-5 pb-5">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-white/60">Solde total</span>
        <span aria-hidden="true" className="font-display text-[13px] font-bold tracking-tight text-white/50">Mes Finances</span>
      </div>
      <div className="mt-3 mb-1 text-[42px] leading-none"><BigAmount value={o.total} /></div>
      {o.reserved > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Disponible</div>
            <div className="mt-0.5 text-[15px] font-bold text-[#6af5be]"><Money value={o.available} /></div>
          </div>
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Mis de côté</div>
            <div className="mt-0.5 text-[15px] font-bold"><Money value={o.reserved} /></div>
          </div>
        </div>
      )}
    </section>
  );
}

export function AccountStrip() {
  const o = useAccountsOverview();
  if (!o.active.length) return null;
  return (
    <div className="-mx-4 mb-3.5 flex gap-2.5 overflow-x-auto px-4 pb-1.5 [scrollbar-width:none]">
      {o.active.map((a) => (
        <Link key={a.id} to="/plus/comptes" className="press shadow-card min-w-[148px] shrink-0 rounded-[22px] border border-line bg-surface px-4 py-3.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-muted">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.color || 'var(--primary)' }} />
            <span className="truncate">{a.typeInfo.emoji} {a.name}</span>
          </div>
          <div className="mt-1.5 font-display text-[19px] font-bold tracking-tight"><Money value={a.balance} /></div>
        </Link>
      ))}
    </div>
  );
}
