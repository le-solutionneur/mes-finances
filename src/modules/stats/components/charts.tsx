// SVG charts (dataviz method): one hue for magnitude, validated blue/orange pair for two series,
// 4 px rounded data ends, recessive grid, tap/hover shows values, a table view for every chart.
import { useState } from 'react';
import { compactAmount, formatMoney } from '@/shared/lib/money';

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
      <summary className="flex min-h-9 cursor-pointer items-center text-muted">Voir les valeurs</summary>
      <table className="tabular w-full border-collapse">
        <thead><tr>{headers.map((h, i) => <th key={h} scope="col" className={`border-b border-line px-1.5 py-1 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i} className="border-b border-line px-1.5 py-1 text-right">{c}</td> : <th key={i} scope="row" className="border-b border-line px-1.5 py-1 text-left font-semibold">{c}</th>))}</tr>)}</tbody>
      </table>
    </details>
  );
}

export function HBars({ items }: { items: { label: string; value: number; share?: number; note?: string | null }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div>
      {items.map((item) => (
        <div key={item.label} className="py-1.5">
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">{item.label}</span>
            <span className="tabular whitespace-nowrap">{formatMoney(item.value)}{item.share !== undefined && <span className="text-muted"> · {Math.round(item.share * 100)} %</span>}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-r bg-series-1" style={{ width: `${Math.round((item.value / max) * 100)}%` }} />
          </div>
          {item.note && <div className="mt-0.5 text-sm text-muted">{item.note}</div>}
        </div>
      ))}
    </div>
  );
}

export function GroupedBars({ series, aLabel, bLabel }: { series: { label: string; title: string; a: number; b: number }[]; aLabel: string; bLabel: string }) {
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
      {d && <div aria-live="polite" className="tabular mt-1.5 text-center text-sm">{d.title} — {aLabel} {formatMoney(d.a)} · {bLabel} {formatMoney(d.b)}</div>}
      <div className="mt-1.5 flex justify-center gap-3.5 text-[13px] text-muted">
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-[3px] bg-series-1 align-[-1px]" />{aLabel}</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-[3px] bg-series-2 align-[-1px]" />{bLabel}</span>
      </div>
      <ValuesTable headers={['Mois', aLabel, bLabel]} rows={series.map((p) => [p.title, formatMoney(p.a), formatMoney(p.b)])} />
    </div>
  );
}

export function LineChart({ points, name }: { points: { label: string; title: string; value: number }[]; name: string }) {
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
        <path d={points.map((q, i) => `${i ? 'L' : 'M'}${x(i)},${s.y(q.value)}`).join(' ')} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((q, i) => <circle key={i} cx={x(i)} cy={s.y(q.value)} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} opacity={i === sel ? 1 : 0} data-value={q.value} />)}
        <XLabels labels={points.map((q) => q.label)} x={x} />
        {points.map((_, i) => <rect key={`hit${i}`} x={x(i) - (step || PLOT_W) / 2} y={0} width={step || PLOT_W} height={H} fill="transparent" className="cursor-pointer" onClick={() => setSel(i)} onPointerEnter={() => setSel(i)} />)}
      </svg>
      {p && <div aria-live="polite" className="tabular mt-1.5 text-center text-sm">{p.title} : {formatMoney(p.value)}</div>}
      <ValuesTable headers={['Mois', name]} rows={points.map((q) => [q.title, formatMoney(q.value)])} />
    </div>
  );
}
