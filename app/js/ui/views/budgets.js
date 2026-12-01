// Monthly budgets per category (spec §5.7).
import { h } from '../dom.js';
import { openSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { createKeypad } from '../keypad.js';
import { pageHead, monthNav, money, activeCategories, errorBox, attempt, emptyState, guard } from '../common.js';
import { budgetStatus, budgetFor } from '../../logic/budgets.js';
import { monthOf, formatMonthFr } from '../../logic/dates.js';
import { formatAmount } from '../../logic/money.js';

let ym = null;

function openBudgetSheet(ctx, category, month, current) {
  const { store } = ctx;
  let amount = current ? String(current) : '';
  const errors = errorBox();
  const display = h('div', { class: 'amount-display' });
  const show = () => display.replaceChildren(amount ? formatAmount(Number(amount)) : '0', h('span', { class: 'cur' }, 'FCFA / mois'));
  show();
  const save = guard(async (value) => {
    const r = await attempt(errors, () => store.setBudget(category.id, month, value));
    if (!r.ok) return;
    sheet.close();
    showToast(value ? 'Budget enregistré.' : 'Budget retiré.');
  });
  const sheet = openSheet({
    title: `${category.emoji} ${category.name}`,
    content: h('div', { class: 'stack entry' },
      h('p', { class: 'muted small' }, `S'applique à partir de ${formatMonthFr(month)} et pour les mois suivants.`),
      display, errors.el,
      createKeypad({ value: amount, onChange: (v) => { amount = v; show(); }, onSubmit: () => save(Number(amount || 0)) }),
      current > 0 && h('button', { class: 'btn ghost block', type: 'button', onClick: () => save(0) }, 'Retirer ce budget')),
  });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const current = monthOf(today);
  if (!ym) ym = current;
  const editable = ym >= current;
  const status = budgetStatus({ budgets: s.budgets, categories: s.categories, transactions: s.transactions, ym, today });
  const budgeted = new Set(status.map((x) => x.categoryId));
  const others = activeCategories(s, 'expense').filter((c) => !budgeted.has(c.id));
  const totalBudget = status.reduce((t, x) => t + x.budget, 0);
  const totalSpent = status.reduce((t, x) => t + x.spent, 0);
  const totalRatio = totalBudget ? totalSpent / totalBudget : 0;
  const level = totalRatio < 0.8 ? 'ok' : totalRatio <= 1 ? 'warn' : 'over';
  const pace = status.length ? status[0].pace : 0;

  const bar = (ratio, lvl, showPace) => h('div', { class: `progress ${lvl}` },
    h('div', { class: 'fill', style: { width: `${Math.min(100, Math.round(ratio * 100))}%` } }),
    showPace && pace > 0 && pace < 1 ? h('div', { class: 'marker', style: { left: `${Math.round(pace * 100)}%` }, title: 'Part du mois écoulée' }) : null);

  const row = (x) => {
    const c = store.categoriesById.get(x.categoryId);
    return h('button', {
      class: 'item', type: 'button', style: { flexWrap: 'wrap' }, disabled: !editable,
      onClick: () => openBudgetSheet(ctx, c, ym, budgetFor(s.budgets, c.id, ym)),
    },
    h('span', { class: 'emoji', 'aria-hidden': 'true' }, c.emoji),
    h('span', { class: 'main' },
      h('div', { class: 'title' }, c.name),
      h('div', { class: 'sub' }, `${formatAmount(x.spent)} / ${formatAmount(x.budget)} FCFA · reste `, money(x.remaining, { colored: x.remaining < 0 }))),
    h('span', { class: `badge ${x.level}` }, `${Math.round(x.ratio * 100)} %`),
    h('div', { style: { flexBasis: '100%', paddingLeft: '52px' } }, bar(x.ratio, x.level, ym === current)));
  };

  return h('div', {},
    pageHead('Budgets', { back: '#/plus' }),
    monthNav(ym, (v) => { ym = v; ctx.refresh(); }),
    !editable && h('div', { class: 'banner info' }, 'Les budgets des mois passés ne sont plus modifiables.'),
    status.length > 0 && h('div', { class: 'card stack' },
      h('div', { class: 'kpis' },
        h('div', {}, h('div', { class: 'k-label' }, 'Budget'), h('div', { class: 'k-value' }, money(totalBudget))),
        h('div', {}, h('div', { class: 'k-label' }, 'Dépensé'), h('div', { class: 'k-value' }, money(totalSpent))),
        h('div', {}, h('div', { class: 'k-label' }, 'Reste'), h('div', { class: 'k-value' }, money(totalBudget - totalSpent, { colored: totalBudget - totalSpent < 0 })))),
      bar(totalRatio, level, ym === current),
      ym === current && h('p', { class: 'small muted' }, 'Le petit trait indique la part du mois déjà écoulée : si la barre le dépasse, vous dépensez plus vite que prévu.')),
    status.length ? h('div', { class: 'card tight' }, status.map(row))
      : emptyState('🎯', 'Aucun budget pour ce mois. Choisissez une catégorie ci-dessous pour fixer un plafond.'),
    others.length > 0 && h('h3', { style: { margin: '18px 4px 8px' } }, 'Sans budget'),
    others.length > 0 && h('div', { class: 'card tight' }, others.map((c) => h('div', { class: 'item', style: { cursor: 'default' } },
      h('span', { class: 'emoji', 'aria-hidden': 'true' }, c.emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, c.name)),
      editable && h('button', { class: 'btn secondary', type: 'button', onClick: () => openBudgetSheet(ctx, c, ym, 0) }, 'Définir')))));
}
