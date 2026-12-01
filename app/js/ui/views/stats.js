// Statistics (spec §5.11): expenses by category, 12 months of income/expenses, total balance.
import { h } from '../dom.js';
import { pageHead, monthNav, emptyState } from '../common.js';
import { hBars, groupedBars, lineChart } from '../charts.js';
import { expenseByCategory, categoryAverage, monthlySeries, balanceSeries, firstTrackedMonth } from '../../logic/stats.js';
import { monthOf, monthDiff, formatMonthFr } from '../../logic/dates.js';

const SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const short = (ym) => SHORT[Number(ym.slice(5, 7)) - 1];
let ym = null;

function trend(amount, average) {
  if (!average) return null;
  const pct = Math.round(((amount - average) / average) * 100);
  if (pct === 0) return '= moyenne des 3 mois précédents';
  return `${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)} % vs moyenne des 3 mois précédents`;
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const current = monthOf(today);
  if (!ym) ym = current;
  const byCat = expenseByCategory(s.transactions, ym);
  // Only the months actually followed (at most 12): months before the first account would read as zeros.
  const first = firstTrackedMonth(s.accounts, s.transactions) || ym;
  const months = Math.max(1, Math.min(12, monthDiff(first, ym) + 1));
  const series = monthlySeries(s.transactions, ym, months);
  const balances = balanceSeries(s.accounts, s.transactions, ym, today, months);
  const hasHistory = series.some((m) => m.income || m.expense);
  const pointTitle = (m) => (m === current ? "Aujourd'hui" : m > current ? formatMonthFr(m) : `Fin ${formatMonthFr(m)}`);

  return h('div', {},
    pageHead('Statistiques'),
    monthNav(ym, (v) => { ym = v; ctx.refresh(); }),
    h('section', { class: 'card' },
      h('div', { class: 'card-title' }, h('h3', {}, 'Dépenses par catégorie')),
      byCat.length
        ? hBars(byCat.map((x) => {
          const c = store.categoriesById.get(x.categoryId);
          return {
            label: c ? `${c.emoji} ${c.name}` : '—', value: x.amount, share: x.share,
            note: trend(x.amount, categoryAverage(s.transactions, x.categoryId, ym)),
          };
        }))
        : emptyState('📭', `Aucune dépense en ${formatMonthFr(ym)}.`)),
    h('section', { class: 'card' },
      h('div', { class: 'card-title' }, h('h3', {}, months > 1 ? `Entrées et dépenses — ${months} mois` : 'Entrées et dépenses')),
      hasHistory
        ? groupedBars(series.map((m) => ({ label: short(m.ym), title: formatMonthFr(m.ym), a: m.income, b: m.expense })),
          { aLabel: 'Entrées', bLabel: 'Dépenses' })
        : emptyState('📊', 'Pas encore assez de données.')),
    h('section', { class: 'card' },
      h('div', { class: 'card-title' }, h('h3', {}, months > 1 ? `Solde total — ${months} mois` : 'Solde total')),
      months > 1
        ? lineChart(balances.map((b) => ({ label: short(b.ym), title: pointTitle(b.ym), value: b.balance })), { name: 'Solde total' })
        : emptyState('📈', "L'évolution apparaîtra dès le deuxième mois de suivi.")));
}
