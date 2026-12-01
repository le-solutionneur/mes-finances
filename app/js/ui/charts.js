// Small SVG/HTML charts, no library. Colors come from CSS variables (--series-1, --series-2)
// so light and dark themes each use their own validated steps.
import { h, s } from './dom.js';
import { formatMoney, compactAmount } from '../logic/money.js';

const W = 340;
const H = 180;
const PAD = { l: 40, r: 6, t: 12, b: 22 };
const PLOT_W = W - PAD.l - PAD.r;
const PLOT_H = H - PAD.t - PAD.b;

// Bar with a 4px rounded data end and a square end on the baseline.
function barPath(x, y, w, height) {
  if (height <= 0) return `M${x},${y} H${x + w}`;
  const r = Math.min(4, w / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + height} Z`;
}

function labelStep(n) {
  return Math.max(1, Math.ceil(n / 6));
}

function valuesTable(headers, rows) {
  return h('details', { class: 'chart-table' },
    h('summary', {}, 'Voir les valeurs'),
    h('table', {},
      h('thead', {}, h('tr', {}, headers.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => (i === 0 ? h('th', { scope: 'row' }, c) : h('td', {}, c))))))));
}

// Vertical scale covering 0, so bars and the zero line stay anchored.
function scale(values) {
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (min === max) max = min + 1;
  const y = (v) => PAD.t + ((max - v) / (max - min)) * PLOT_H;
  return { min, max, y };
}

function axis(svg, { min, max, y }) {
  const lines = [max, ...(min < 0 ? [0] : []), min];
  for (const v of lines) {
    svg.appendChild(s('line', { class: 'grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v), 'stroke-dasharray': v === 0 ? '' : '2 3' }));
    svg.appendChild(s('text', { class: 'axis', x: PAD.l - 6, y: y(v) + 4, 'text-anchor': 'end' }, compactAmount(v)));
  }
}

function xLabels(svg, labels, centerX) {
  const step = labelStep(labels.length);
  labels.forEach((label, i) => {
    if (i % step !== 0 && i !== labels.length - 1) return;
    svg.appendChild(s('text', { class: 'axis', x: centerX(i), y: H - 6, 'text-anchor': 'middle' }, label));
  });
}

export function hBars(items) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return h('div', { class: 'hbars' }, items.map((item) => h('div', { class: 'row' },
    h('div', { class: 'row-head' },
      h('span', { class: 'lbl' }, item.label),
      h('span', { class: 'num' }, formatMoney(item.value), item.share !== undefined ? h('span', { class: 'muted' }, ` · ${Math.round(item.share * 100)} %`) : null)),
    h('div', { class: 'track' }, h('div', { class: 'bar', style: { width: `${Math.round((item.value / max) * 100)}%` } })),
    item.note ? h('div', { class: 'small muted', style: { marginTop: '2px' } }, item.note) : null)));
}

export function groupedBars(series, { aLabel, bLabel }) {
  const sc = scale(series.flatMap((d) => [d.a, d.b]));
  const n = series.length;
  const groupW = PLOT_W / n;
  const barW = Math.max(3, Math.min(14, (groupW - 6) / 2 - 1));
  const center = (i) => PAD.l + groupW * i + groupW / 2;
  const caption = h('div', { class: 'caption', 'aria-live': 'polite' });
  const band = s('rect', { class: 'band', y: PAD.t, width: groupW, height: PLOT_H, rx: 4, opacity: 0 });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${aLabel} et ${bLabel} par mois` }, band);
  axis(svg, sc);
  series.forEach((d, i) => {
    [[d.a, 'var(--series-1)', -barW - 1], [d.b, 'var(--series-2)', 1]].forEach(([v, color, dx]) => {
      const height = sc.y(0) - sc.y(v);
      svg.appendChild(s('path', { d: barPath(center(i) + dx, sc.y(v), barW, height), fill: color, 'data-value': v, 'data-h': Math.round(height) }));
    });
  });
  xLabels(svg, series.map((d) => d.label), center);
  const select = (i) => {
    const d = series[i];
    band.setAttribute('x', PAD.l + groupW * i);
    band.setAttribute('opacity', 1);
    caption.textContent = `${d.title || d.label} — ${aLabel} ${formatMoney(d.a)} · ${bLabel} ${formatMoney(d.b)}`;
  };
  series.forEach((_, i) => {
    const hit = s('rect', { class: 'hit', x: PAD.l + groupW * i, y: 0, width: groupW, height: H, fill: 'transparent', 'data-index': i });
    hit.addEventListener('click', () => select(i));
    hit.addEventListener('pointerenter', () => select(i));
    svg.appendChild(hit);
  });
  if (n) select(n - 1);
  return h('div', { class: 'chart' }, svg, caption,
    h('div', { class: 'legend' },
      h('span', {}, h('span', { class: 'dot', style: { background: 'var(--series-1)' } }), aLabel),
      h('span', {}, h('span', { class: 'dot', style: { background: 'var(--series-2)' } }), bLabel)),
    valuesTable(['Mois', aLabel, bLabel], series.map((d) => [d.title || d.label, formatMoney(d.a), formatMoney(d.b)])));
}

export function lineChart(points, { name = 'Solde' } = {}) {
  const sc = scale(points.map((p) => p.value));
  const n = points.length;
  const step = n > 1 ? PLOT_W / (n - 1) : 0;
  const x = (i) => (n > 1 ? PAD.l + step * i : PAD.l + PLOT_W / 2);
  const caption = h('div', { class: 'caption', 'aria-live': 'polite' });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${name} par mois` });
  axis(svg, sc);
  const cross = s('line', { class: 'cross', y1: PAD.t, y2: PAD.t + PLOT_H, opacity: 0 });
  svg.appendChild(cross);
  svg.appendChild(s('path', {
    d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${sc.y(p.value)}`).join(' '),
    fill: 'none', stroke: 'var(--series-1)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
  }));
  const dots = points.map((p, i) => {
    const dot = s('circle', { cx: x(i), cy: sc.y(p.value), r: 4, fill: 'var(--series-1)', stroke: 'var(--surface)', 'stroke-width': 2, 'data-value': p.value, opacity: 0 });
    svg.appendChild(dot);
    return dot;
  });
  xLabels(svg, points.map((p) => p.label), x);
  const select = (i) => {
    dots.forEach((d, j) => d.setAttribute('opacity', j === i ? 1 : 0));
    cross.setAttribute('x1', x(i));
    cross.setAttribute('x2', x(i));
    cross.setAttribute('opacity', 1);
    caption.textContent = `${points[i].title || points[i].label} : ${formatMoney(points[i].value)}`;
  };
  points.forEach((_, i) => {
    const w = n > 1 ? step : PLOT_W;
    const hit = s('rect', { class: 'hit', x: x(i) - w / 2, y: 0, width: w, height: H, fill: 'transparent', 'data-index': i });
    hit.addEventListener('click', () => select(i));
    hit.addEventListener('pointerenter', () => select(i));
    svg.appendChild(hit);
  });
  if (n) select(n - 1);
  return h('div', { class: 'chart' }, svg, caption,
    valuesTable(['Mois', name], points.map((p) => [p.title || p.label, formatMoney(p.value)])));
}
