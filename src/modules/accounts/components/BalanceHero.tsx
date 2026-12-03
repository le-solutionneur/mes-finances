import { Link } from '@tanstack/react-router';
import { BigAmount, Money, cx } from '@/shared/components/ui';
import { IconDown, IconEye, IconEyeOff, IconUp } from '@/shared/components/ui/icons';
import { useHiddenAmounts } from '@/shared/hooks/usePrivacy';
import { useCountUp } from '@/shared/hooks/useCountUp';
import { useAccountsOverview } from '../hooks/useAccountsOverview';

// 30-day curve drawn on the card (decorative: the figures are given in text just above).
function Sparkline({ points }: { points: number[] }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  if (points.length < 2 || min === max) return null;
  const W = 300;
  const H = 46;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => 4 + (1 - (v - min) / (max - min)) * (H - 8);
  const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <div aria-hidden="true" className="relative mt-3 h-[46px]">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible">
        <defs>
          <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6af5be" stopOpacity="0.32" />
            <stop offset="1" stopColor="#6af5be" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#spark-fill)" className="animate-fade-in" />
        <path d={line} pathLength={1} fill="none" stroke="#6af5be" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="animate-spark" />
      </svg>
      {/* HTML dot: the stretched SVG would turn a circle into an oval. */}
      <span className="animate-pop absolute -right-1 h-2 w-2 rounded-full bg-[#ecfff7] shadow-[0_0_10px_2px_rgba(106,245,190,0.7)]" style={{ top: `calc(${(y(last) / H) * 100}% - 4px)` }} />
    </div>
  );
}

// The « black card »: total balance, dark in both themes. A tap on the amount (or the eye) hides the figures.
export function BalanceHero() {
  const o = useAccountsOverview();
  const [hidden, toggle] = useHiddenAmounts();
  const shown = useCountUp(o.total);
  // Masked: no colour, no arrow, no curve, so nothing tells the trend either.
  const delta = hidden ? 0 : o.trend.monthDelta;
  return (
    <section className="hero-card animate-rise mb-3.5 rounded-[30px] px-5 pt-5 pb-5">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-white/60">Solde total</span>
        <button type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? 'Afficher les montants' : 'Masquer les montants'}
          className="press -mr-2 grid h-9 w-9 place-items-center rounded-full text-white/70 hover:bg-white/10">
          {hidden ? <IconEyeOff size={19} /> : <IconEye size={19} />}
        </button>
      </div>
      <button type="button" onClick={toggle} aria-label={hidden ? 'Solde masqué, toucher pour afficher' : undefined}
        className="mt-1.5 mb-1 block text-left text-[42px] leading-none">
        <BigAmount value={shown} />
      </button>
      <div className="mt-2.5 flex items-center gap-2 text-[13px] font-semibold text-white/65">
        <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold',
          delta > 0 ? 'bg-[#6af5be]/15 text-[#6af5be]' : delta < 0 ? 'bg-[#ff8e9e]/15 text-[#ff9fad]' : 'bg-white/10 text-white/80')}>
          {delta > 0 ? <IconUp size={13} /> : delta < 0 ? <IconDown size={13} /> : null}
          <Money value={delta} signed />
        </span>
        <span>ce mois-ci</span>
      </div>
      {!hidden && <Sparkline points={o.trend.points} />}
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
