// Operations list (spec §5.6): month navigation, filters, search, tap to edit.
import { h } from '../dom.js';
import { pageHead, monthNav, money, emptyState, activeAccounts, activeCategories } from '../common.js';
import { monthOf, monthRange, formatDateFr } from '../../logic/dates.js';
import { periodTotals } from '../../logic/balances.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterTransactions(transactions, { ym, accountId, categoryId, type, query } = {}) {
  const { start, end } = monthRange(ym);
  const q = norm(query).trim();
  return transactions
    .filter((t) => t.date >= start && t.date <= end
      && (!accountId || t.accountId === accountId || t.toAccountId === accountId)
      && (!categoryId || t.categoryId === categoryId)
      && (!type || t.type === type)
      && (!q || norm(t.note).includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
}

// Expects transactions already sorted by date; total = income − expense of the day.
export function groupByDay(transactions) {
  const groups = [];
  let current = null;
  for (const t of transactions) {
    if (!current || current.date !== t.date) {
      current = { date: t.date, total: 0, items: [] };
      groups.push(current);
    }
    current.items.push(t);
    if (t.type === 'income') current.total += t.amount;
    else if (t.type === 'expense') current.total -= t.amount;
  }
  return groups;
}

// One line of the list. Fees of a transfer are shown inside the transfer line.
export function operationRow(ctx, tx, { fee } = {}) {
  const { store } = ctx;
  const accounts = store.accountsById;
  const cat = tx.categoryId ? store.categoriesById.get(tx.categoryId) : null;
  const acc = (id) => (accounts.get(id) ? accounts.get(id).name : '?');
  let emoji = cat ? cat.emoji : '•';
  let title = cat ? cat.name : '';
  let sub = acc(tx.accountId);
  let amount = tx.type === 'expense' ? -tx.amount : tx.amount;
  let colored = true;
  if (tx.type === 'transfer') {
    emoji = '⇄';
    title = 'Transfert';
    sub = `${acc(tx.accountId)} → ${acc(tx.toAccountId)}${fee ? ` · frais ${fee.amount}` : ''}`;
    colored = false;
  } else if (tx.type === 'adjustment') {
    emoji = '⚖️';
    title = 'Correction de solde';
    amount = tx.direction === 'in' ? tx.amount : -tx.amount;
  } else if (tx.type === 'debt') {
    emoji = '🤝';
    title = tx.note || 'Prêt / emprunt';
    amount = tx.direction === 'in' ? tx.amount : -tx.amount;
  }
  if (tx.note && tx.type !== 'debt') sub += ` · ${tx.note}`;
  return h('button', { class: 'item', type: 'button', onClick: () => ctx.openEntry({ tx }) },
    h('span', { class: 'emoji', 'aria-hidden': 'true' }, emoji),
    h('span', { class: 'main' }, h('div', { class: 'title' }, title), h('div', { class: 'sub' }, sub)),
    h('span', { class: 'end' }, money(amount, { signed: colored, colored })));
}

function foldFees(items) {
  const ids = new Set(items.map((t) => t.id));
  const fees = new Map();
  const rows = [];
  for (const t of items) {
    if (t.type === 'expense' && t.linkedId && ids.has(t.linkedId)) fees.set(t.linkedId, t);
  }
  for (const t of items) {
    if (t.type === 'expense' && t.linkedId && ids.has(t.linkedId)) continue;
    rows.push({ tx: t, fee: fees.get(t.id) });
  }
  return rows;
}

const filters = { ym: null, accountId: '', categoryId: '', type: '', query: '' };

export function render(ctx) {
  const { store } = ctx;
  const state = store.state;
  if (!filters.ym) filters.ym = monthOf(ctx.today());
  const listEl = h('div');
  const summaryEl = h('div', { class: 'kpis card' });

  function renderList() {
    const list = filterTransactions(state.transactions, filters);
    const { start, end } = monthRange(filters.ym);
    const totals = periodTotals(list, start, end);
    summaryEl.replaceChildren(
      h('div', {}, h('div', { class: 'k-label' }, 'Entrées'), h('div', { class: 'k-value' }, money(totals.income, { colored: true }))),
      h('div', {}, h('div', { class: 'k-label' }, 'Dépenses'), h('div', { class: 'k-value' }, money(-totals.expense, { colored: true }))),
      h('div', {}, h('div', { class: 'k-label' }, 'Différence'), h('div', { class: 'k-value' }, money(totals.net, { signed: true, colored: true }))));
    if (!list.length) {
      const filtered = filters.accountId || filters.categoryId || filters.type || filters.query;
      listEl.replaceChildren(emptyState('🗒️', filtered ? 'Aucune opération ne correspond à ces filtres.' : 'Aucune opération ce mois-ci.'));
      return;
    }
    listEl.replaceChildren(...groupByDay(list).map((g) => h('section', {},
      h('div', { class: 'day-head' }, h('span', {}, formatDateFr(g.date)), money(g.total, { signed: true })),
      h('div', { class: 'card tight' }, foldFees(g.items).map((r) => operationRow(ctx, r.tx, { fee: r.fee }))))));
  }

  const select = (value, options, onChange, label) => h('select', {
    class: 'input', 'aria-label': label, onChange: (e) => { onChange(e.target.value); renderList(); },
  }, options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));

  const search = h('input', {
    class: 'input', type: 'search', placeholder: 'Rechercher dans les notes', value: filters.query, 'aria-label': 'Rechercher',
    onInput: (e) => { filters.query = e.target.value; renderList(); },
  });

  const accounts = [{ value: '', label: 'Tous les comptes' }, ...activeAccounts(state).map((a) => ({ value: a.id, label: a.name }))];
  const categories = [{ value: '', label: 'Toutes catégories' },
    ...[...activeCategories(state, 'expense'), ...activeCategories(state, 'income')].map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` }))];
  const types = [{ value: '', label: 'Tous types' }, { value: 'expense', label: 'Dépenses' }, { value: 'income', label: 'Entrées' },
    { value: 'transfer', label: 'Transferts' }, { value: 'adjustment', label: 'Corrections' }, { value: 'debt', label: 'Prêts/emprunts' }];

  renderList();
  return h('div', {},
    pageHead('Opérations'),
    monthNav(filters.ym, (ym) => { filters.ym = ym; ctx.refresh(); }),
    h('div', { class: 'stack', style: { marginBottom: '14px' } },
      search,
      h('div', { class: 'grid-2' },
        select(filters.accountId, accounts, (v) => { filters.accountId = v; }, 'Compte'),
        select(filters.type, types, (v) => { filters.type = v; }, 'Type')),
      select(filters.categoryId, categories, (v) => { filters.categoryId = v; }, 'Catégorie')),
    summaryEl,
    listEl);
}
