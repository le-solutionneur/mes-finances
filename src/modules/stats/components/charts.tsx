// SVG charts (dataviz method): one hue for magnitude, validated blue/orange pair for two series,
// 4 px rounded data ends, recessive grid, tap/hover shows values, a table view for every chart.
import { useState } from 'react';
import { useMoneyFormat } from '@/shared/hooks/usePrivacy';

const W = 340;
const H = 180;
const PAD = { l: 40, r: 6, t: 12, b: 22 };
const PLOT_W = W - PAD.l - PAD.r;
const PLOT_H = H - PAD.t - PAD.b;

function barPath(x: number, y: number, w: number, height: number) {
  if (height <= 0) return `M${x},${y} H${x + w}`;
  const r = Math.min(4, w / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + height} Z`;
}

function scale(values: number[]) {
  const min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (min === max) max = min + 1;
  return { min, max, y: (v: number) => PAD.t + ((max - v) / (max - min)) * PLOT_H };
}

function Axis({ s }: { s: ReturnType<typeof scale> }) {
  const { compact: compactAmount } = useMoneyFormat();
  const lines = [s.max, ...(s.min < 0 ? [0] : []), s.min];
  return (
    <>
      {lines.map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={s.y(v)} y2={s.y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? undefined : '2 3'} />
          <text x={PAD.l - 6} y={s.y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">{compactAmount(v)}</text>
        </g>
      ))}
    </>
  );
}

function XLabels({ labels, x }: { labels: string[]; x: (i: number) => number }) {
  const step = Math.max(1, Math.ceil(labels.length / 6));
  return <>{labels.map((l, i) => ((i % step === 0 || i === labels.length - 1) ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted text-[11px]">{l}</text> : null))}</>;
}

function ValuesTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <details className="mt-2 text-[13px]">
      <summary className="flex min-h-9 cursor-pointer items-center font-semibold text-muted">Voir les valeurs</summary>
      <table className="tabular w-full border-collapse">
        <thead><tr>{headers.map((h, i) => <th key={h} scope="col" className={`border-b border-line px-1.5 py-1 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i} className="border-b border-line px-1.5 py-1 text-right">{c}</td> : <th key={i} scope="row" className="border-b border-line px-1.5 py-1 text-left font-semibold">{c}</th>))}</tr>)}</tbody>
      </table>
    </details>
  );
}

export function HBars({ items }: { items: { label: string; emoji?: string; name?: string; color?: string; value: number; share?: number; note?: string | null }[] }) {
  const { money: formatMoney } = useMoneyFormat();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex flex-col gap-1">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3 py-1.5">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-surface-2 text-lg"
            style={item.color ? { background: `color-mix(in srgb, ${item.color} 22%, var(--surface-2))` } : undefined}>{item.emoji ?? '•'}</span>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[15px] font-bold tracking-tight">{item.name ?? item.label}</span>
              <span className="tabular font-display text-[15px] font-bold whitespace-nowrap">{formatMoney(item.value)}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-series-1 transition-[width] duration-500" style={{ width: `${Math.max(2, Math.round((item.value / max) * 100))}%` }} />
              </div>
              {item.share !== undefined && <span className="tabular w-9 text-right text-[12px] font-bold text-muted">{Math.round(item.share * 100)} %</span>}
            </div>
            {item.note && <div className="mt-1 text-[12px] font-semibold text-muted">{item.note}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function GroupedBars({ series, aLabel, bLabel }: { series: { label: string; title: string; a: number; b: number }[]; aLabel: string; bLabel: string }) {
  const { money: formatMoney } = useMoneyFormat();
  const [sel, setSel] = useState(series.length - 1);
  const s = scale(series.flatMap((d) => [d.a, d.b]));
  const groupW = PLOT_W / series.length;
  const barW = Math.max(3, Math.min(14, (groupW - 6) / 2 - 1));
  const center = (i: number) => PAD.l + groupW * i + groupW / 2;
  const d = series[sel];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${aLabel} et ${bLabel} par mois`} className="block h-auto w-full overflow-visible">
        {d && <rect x={PAD.l + groupW * sel} y={PAD.t} width={groupW} height={PLOT_H} rx={4} fill="var(--surface-2)" />}
        <Axis s={s} />
        {series.map((p, i) => (
          <g key={p.label + i}>
            <path d={barPath(center(i) - barW - 1, s.y(p.a), barW, s.y(0) - s.y(p.a))} fill="var(--series-1)" data-value={p.a} />
            <path d={barPath(center(i) + 1, s.y(p.b), barW, s.y(0) - s.y(p.b))} fill="var(--series-2)" data-value={p.b} />
          </g>
        ))}
        <XLabels labels={series.map((p) => p.label)} x={center} />
        {series.map((_, i) => <rect key={`hit${i}`} x={PAD.l + groupW * i} y={0} width={groupW} height={H} fill="transparent" className="cursor-pointer" onClick={() => setSel(i)} onPointerEnter={() => setSel(i)} />)}
      </svg>
      {d && (
        <div aria-live="polite" className="mt-2.5">
          <div className="mb-1.5 text-center text-[12px] font-bold tracking-[0.06em] text-muted uppercase">{d.title}</div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-surface-2 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-muted"><span className="h-2.5 w-2.5 rounded-[3px] bg-series-1" />{aLabel}</div>
              <div className="tabular font-display text-[16px] font-bold">{formatMoney(d.a)}</div>
            </div>
            <div className="rounded-2xl bg-surface-2 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-muted"><span className="h-2.5 w-2.5 rounded-[3px] bg-series-2" />{bLabel}</div>
              <div className="tabular font-display text-[16px] font-bold">{formatMoney(d.b)}</div>
            </div>
          </div>
        </div>
      )}
      <ValuesTable headers={['Mois', aLabel, bLabel]} rows={series.map((p) => [p.title, formatMoney(p.a), formatMoney(p.b)])} />
    </div>
  );
}

export function LineChart({ points, name }: { points: { label: string; title: string; value: number }[]; name: string }) {
  const { money: formatMoney } = useMoneyFormat();
  const [sel, setSel] = useState(points.length - 1);
  const s = scale(points.map((p) => p.value));
  const step = points.length > 1 ? PLOT_W / (points.length - 1) : 0;
  const x = (i: number) => (points.length > 1 ? PAD.l + step * i : PAD.l + PLOT_W / 2);
  const p = points[sel];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} par mois`} className="block h-auto w-full overflow-visible">
        <Axis s={s} />
        {p && <line x1={x(sel)} x2={x(sel)} y1={PAD.t} y2={PAD.t + PLOT_H} stroke="var(--muted)" strokeDasharray="3 3" />}
        <defs>
          <linearGradient id="line-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--series-1)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--series-1)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {points.length > 1 && <path d={`${points.map((q, i) => `${i ? 'L' : 'M'}${x(i)},${s.y(q.value)}`).join(' ')} L${x(points.length - 1)},${s.y(s.min)} L${x(0)},${s.y(s.min)} Z`} fill="url(#line-area)" />}
        <path d={points.map((q, i) => `${i ? 'L' : 'M'}${x(i)},${s.y(q.value)}`).join(' ')} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((q, i) => <circle key={i} cx={x(i)} cy={s.y(q.value)} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} opacity={i === sel ? 1 : 0} data-value={q.value} />)}
        <XLabels labels={points.map((q) => q.label)} x={x} />
        {points.map((_, i) => <rect key={`hit${i}`} x={x(i) - (step || PLOT_W) / 2} y={0} width={step || PLOT_W} height={H} fill="transparent" className="cursor-pointer" onClick={() => setSel(i)} onPointerEnter={() => setSel(i)} />)}
      </svg>
      {p && (
        <div aria-live="polite" className="mt-2.5 flex items-baseline justify-between rounded-2xl bg-surface-2 px-3.5 py-2.5">
          <span className="text-[13px] font-bold text-muted">{p.title}</span>
          <span className="tabular font-display text-[17px] font-bold">{formatMoney(p.value)}</span>
        </div>
      )}
      <ValuesTable headers={['Mois', name]} rows={points.map((q) => [q.title, formatMoney(q.value)])} />
    </div>
  );
}
