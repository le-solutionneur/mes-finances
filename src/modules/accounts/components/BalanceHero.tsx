import { Link } from '@tanstack/react-router';
import { Money } from '@/shared/components/ui';
import { useAccountsOverview } from '../hooks/useAccountsOverview';

export function BalanceHero() {
  const o = useAccountsOverview();
  return (
    <section className="mb-3.5 rounded-[20px] bg-gradient-to-br from-primary to-primary-strong p-5 text-on-primary">
      <div className="text-sm opacity-85">Solde total</div>
      <div className="tabular my-0.5 text-[34px] font-bold tracking-tight"><Money value={o.total} /></div>
      {o.reserved > 0 && (
        <div className="flex justify-between gap-3 text-sm opacity-90">
          <span>dont mis de côté <Money value={o.reserved} /></span>
          <span>disponible <Money value={o.available} /></span>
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
        <Link key={a.id} to="/plus/comptes" className="min-w-[140px] shrink-0 rounded-[14px] border-l-4 bg-surface px-3.5 py-3 shadow-sm" style={{ borderLeftColor: a.color || 'var(--primary)' }}>
          <div className="text-[13px] text-muted">{a.typeInfo.emoji} {a.name}</div>
          <div className="text-[17px] font-bold"><Money value={a.balance} /></div>
        </Link>
      ))}
    </div>
  );
}
