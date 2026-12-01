// Home (spec §5.5), from most to least useful.
import { h } from '../dom.js';
import { openSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { createKeypad } from '../keypad.js';
import { money, activeAccounts, accountType, errorBox, attempt, guard } from '../common.js';
import { formatAmount } from '../../logic/money.js';
import { monthOf, monthRange, daysBetween, dateOfIso, formatDateFr, formatDateShort, formatMonthFr } from '../../logic/dates.js';
import { accountBalances, totalBalance, periodTotals } from '../../logic/balances.js';
import { reservedTotal } from '../../logic/goals.js';
import { pendingList } from '../../logic/recurring.js';
import { budgetAlerts } from '../../logic/budgets.js';
import { debtStatus } from '../../logic/debts.js';
import { lastEntryDate } from '../../logic/stats.js';

function lastEntryText(last, today) {
  if (!last) return 'Aucune saisie pour le moment.';
  const days = daysBetween(last, today);
  if (days <= 0) return "Dernière saisie : aujourd'hui";
  if (days === 1) return 'Dernière saisie : hier';
  return `Dernière saisie : il y a ${days} jours`;
}

function ruleLabel(store, rule) {
  if (rule.note) return rule.note;
  if (rule.type === 'transfer') return 'Transfert';
  const c = store.categoriesById.get(rule.categoryId);
  return c ? c.name : 'Opération';
}

function openConfirmSheet(ctx, rule, date) {
  const { store } = ctx;
  let amount = String(rule.amount);
  const errors = errorBox();
  const display = h('div', { class: 'amount-display' });
  const show = () => display.replaceChildren(amount ? formatAmount(Number(amount)) : '0', h('span', { class: 'cur' }, 'FCFA'));
  show();
  const confirm = guard(async () => {
    const r = await attempt(errors, () => store.confirmOccurrence(rule.id, date, Number(amount)));
    if (!r.ok) return;
    sheet.close();
    showToast('Opération enregistrée.');
  });
  const sheet = openSheet({
    title: ruleLabel(store, rule),
    content: h('div', { class: 'stack entry' },
      h('p', { class: 'muted' }, `Échéance du ${formatDateFr(date)}. Ajustez le montant si besoin.`),
      display, errors.el,
      createKeypad({ value: amount, onChange: (v) => { amount = v; show(); }, onSubmit: confirm })),
  });
}

function pendingCard(ctx) {
  const { store } = ctx;
  const pending = pendingList(store.state.recurring, ctx.today());
  if (!pending.length) return null;
  const rules = new Map(store.state.recurring.map((r) => [r.id, r]));
  return h('div', { class: 'card' },
    h('div', { class: 'card-title' }, h('h3', {}, 'À confirmer')),
    pending.map((p) => {
      const rule = rules.get(p.ruleId);
      const signed = rule.type === 'expense' ? -rule.amount : rule.amount;
      return h('div', { class: 'stack', style: { padding: '6px 0' } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } },
          h('div', {}, h('div', { style: { fontWeight: '600' } }, ruleLabel(store, rule)),
            h('div', { class: 'small muted' }, `${formatDateShort(p.date)}${p.count > 1 ? ` · + ${p.count - 1} autre${p.count > 2 ? 's' : ''} échéance${p.count > 2 ? 's' : ''}` : ''}`)),
          money(signed, { signed: rule.type !== 'transfer', colored: rule.type !== 'transfer' })),
        h('div', { class: 'row-buttons' },
          h('button', { class: 'btn secondary', type: 'button', onClick: () => store.skipOccurrence(rule.id, p.date) }, 'Ignorer'),
          h('button', { class: 'btn primary', type: 'button', onClick: () => openConfirmSheet(ctx, rule, p.date) }, 'Confirmer')));
    }));
}

function alertsCard(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const items = [];
  for (const a of budgetAlerts({ budgets: s.budgets, categories: s.categories, transactions: s.transactions, ym: monthOf(today), today })) {
    const c = store.categoriesById.get(a.categoryId);
    const pct = Math.round(a.ratio * 100);
    items.push(h('a', { class: `banner ${a.level === 'over' ? 'danger' : 'warn'}`, href: '#/plus/budgets', style: { color: 'inherit', textDecoration: 'none' } },
      h('span', { 'aria-hidden': 'true' }, a.level === 'over' ? '⛔' : '⚠️'),
      h('span', {}, `${c ? c.name : ''} : ${pct} % du budget du mois`)));
  }
  for (const d of s.debts) {
    const st = debtStatus(d, s.transactions, today);
    if (!st.overdue) continue;
    const text = d.direction === 'lent'
      ? `${d.person} devait vous rembourser ${formatAmount(st.remaining)} FCFA le ${formatDateShort(d.dueDate)}`
      : `Vous deviez rembourser ${formatAmount(st.remaining)} FCFA à ${d.person} le ${formatDateShort(d.dueDate)}`;
    items.push(h('a', { class: 'banner warn', href: '#/plus/prets', style: { color: 'inherit', textDecoration: 'none' } },
      h('span', { 'aria-hidden': 'true' }, '🤝'), h('span', {}, text)));
  }
  return items.length ? h('div', {}, items) : null;
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const ym = monthOf(today);
  const accounts = activeAccounts(s);
  const balances = accountBalances(s.accounts, s.transactions);
  const total = totalBalance(s.accounts, s.transactions);
  const reserved = reservedTotal(s.goals, s.goalMoves);
  const { start, end } = monthRange(ym);
  const month = periodTotals(s.transactions, start, end);
  const lastBackup = s.meta.lastBackupAt ? dateOfIso(s.meta.lastBackupAt) : null;
  const needsBackup = s.transactions.length > 0 && (!lastBackup || daysBetween(lastBackup, today) > 7);

  return h('div', {},
    h('div', { class: 'hero' },
      h('div', { class: 'label' }, 'Solde total'),
      h('div', { class: 'big' }, money(total)),
      reserved > 0 && h('div', { class: 'sub' },
        h('span', {}, 'dont mis de côté ', money(reserved)),
        h('span', {}, 'disponible ', money(total - reserved)))),
    accounts.length > 0 && h('div', { class: 'acc-strip' }, accounts.map((a) => h('button', {
      class: 'acc-card', type: 'button', style: { borderLeftColor: a.color || 'var(--primary)' },
      onClick: () => ctx.navigate('#/plus/comptes'),
    }, h('div', { class: 'name' }, `${accountType(a).emoji} ${a.name}`), h('div', { class: 'bal' }, money(balances.get(a.id)))))),
    h('div', { class: 'card' },
      h('div', { class: 'card-title' }, h('h3', {}, `Ce mois-ci · ${formatMonthFr(ym)}`)),
      h('div', { class: 'kpis' },
        h('div', {}, h('div', { class: 'k-label' }, 'Entrées'), h('div', { class: 'k-value' }, money(month.income, { colored: true }))),
        h('div', {}, h('div', { class: 'k-label' }, 'Dépenses'), h('div', { class: 'k-value' }, money(-month.expense, { colored: true }))),
        h('div', {}, h('div', { class: 'k-label' }, 'Différence'), h('div', { class: 'k-value' }, money(month.net, { signed: true, colored: true }))))),
    pendingCard(ctx),
    alertsCard(ctx),
    !s.transactions.length && h('div', { class: 'card empty' },
      h('span', { class: 'big-emoji', 'aria-hidden': 'true' }, '👇'),
      'Appuyez sur le bouton + pour noter votre première dépense.'),
    needsBackup && h('div', { class: 'banner info' },
      h('span', { 'aria-hidden': 'true' }, '💾'),
      h('span', { class: 'spacer' }, lastBackup ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Pensez à sauvegarder vos données.'),
      h('a', { class: 'btn primary', href: '#/plus/sauvegarde' }, 'Sauvegarder')),
    h('p', { class: 'small muted', style: { textAlign: 'center' } }, lastEntryText(lastEntryDate(s.transactions), today)));
}
