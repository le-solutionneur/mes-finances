// Money lent and borrowed (spec §5.10).
import { h } from '../dom.js';
import { openSheet, confirmSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { createKeypad } from '../keypad.js';
import { pageHead, money, field, segmented, chips, group, amountInput, errorBox, attempt, collapsible, emptyState, activeAccounts, accountType, guard } from '../common.js';
import { debtStatus, debtSummary, repaymentDirection } from '../../logic/debts.js';
import { formatDateShort } from '../../logic/dates.js';
import { formatAmount, parseAmount } from '../../logic/money.js';

function accountChips(ctx, value, onPick) {
  return chips(activeAccounts(ctx.store.state).map((a) => ({ value: a.id, label: `${accountType(a).emoji} ${a.name}` })), value, onPick, { line: true });
}

function openCreateSheet(ctx) {
  const { store } = ctx;
  const accounts = activeAccounts(store.state);
  const form = {
    direction: 'lent', person: '', amount: '', date: ctx.today(), dueDate: '', note: '',
    accountId: accounts[0] && accounts[0].id, affectsAccounts: true,
  };
  const errors = errorBox();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.createDebt({ ...form, amount: parseAmount(form.amount) }));
    if (!r.ok) return;
    sheet.close();
    showToast('Enregistré.');
  });
  const build = () => h('div', { class: 'stack' },
    segmented([{ value: 'lent', label: "J'ai prêté" }, { value: 'borrowed', label: "J'ai emprunté" }], form.direction,
      (v) => { form.direction = v; sheet.setContent(build()); }),
    errors.el,
    h('div', { class: 'grid-2' },
      field(form.direction === 'lent' ? 'À qui' : 'Auprès de qui', h('input', { class: 'input', type: 'text', value: form.person, maxlength: '40', onInput: (e) => { form.person = e.target.value; } })),
      field('Montant (FCFA)', amountInput(form.amount, (v) => { form.amount = v; }))),
    h('div', { class: 'grid-2' },
      field('Date', h('input', { class: 'input', type: 'date', value: form.date, max: ctx.today(), onChange: (e) => { form.date = e.target.value; } })),
      field('Échéance (facultatif)', h('input', { class: 'input', type: 'date', value: form.dueDate, onChange: (e) => { form.dueDate = e.target.value; } }))),
    form.affectsAccounts && group(form.direction === 'lent' ? "L'argent est sorti de" : "L'argent est arrivé sur", accountChips(ctx, form.accountId, (id) => { form.accountId = id; sheet.setContent(build()); })),
    h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: !form.affectsAccounts, onChange: (e) => { form.affectsAccounts = !e.target.checked; sheet.setContent(build()); } }),
      h('span', {}, 'Ne pas toucher aux comptes (dette antérieure à l\'application)')),
    field('Note', h('input', { class: 'input', type: 'text', value: form.note, maxlength: '60', onInput: (e) => { form.note = e.target.value; } })),
    h('button', { class: 'btn primary block', type: 'button', onClick: save }, 'Enregistrer'));
  const sheet = openSheet({ title: 'Nouveau prêt ou emprunt', content: h('div') });
  sheet.setContent(build());
}

function openRepaymentSheet(ctx, debt, remaining) {
  const { store } = ctx;
  let amount = String(remaining);
  let accountId = debt.accountId && store.accountsById.get(debt.accountId) && !store.accountsById.get(debt.accountId).archived
    ? debt.accountId : (activeAccounts(store.state)[0] || {}).id;
  let date = ctx.today();
  const errors = errorBox();
  const display = h('div', { class: 'amount-display' });
  const show = () => display.replaceChildren(amount ? formatAmount(Number(amount)) : '0', h('span', { class: 'cur' }, 'FCFA'));
  show();
  const accountsEl = h('div');
  const paintAccounts = () => accountsEl.replaceChildren(accountChips(ctx, accountId, (id) => { accountId = id; paintAccounts(); }));
  paintAccounts();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.addRepayment(debt.id, { amount: Number(amount || 0), date, accountId }));
    if (!r.ok) return;
    sheet.close();
    showToast('Remboursement enregistré.');
  });
  const sheet = openSheet({
    title: debt.direction === 'lent' ? `${debt.person} me rembourse` : `Je rembourse ${debt.person}`,
    content: h('div', { class: 'stack entry' },
      display, errors.el, accountsEl,
      h('input', { class: 'input', type: 'date', value: date, max: ctx.today(), 'aria-label': 'Date', onChange: (e) => { date = e.target.value; } }),
      createKeypad({ value: amount, onChange: (v) => { amount = v; show(); }, onSubmit: save })),
  });
}

// Correct a typo in the loan itself; the opening account movement follows the new amount.
function openEditSheet(ctx, debt) {
  const { store } = ctx;
  const form = { person: debt.person, amount: String(debt.amount), dueDate: debt.dueDate || '', note: debt.note || '' };
  const errors = errorBox();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.updateDebt(debt.id, { ...form, amount: parseAmount(form.amount) }));
    if (!r.ok) return;
    sheet.close();
    showToast('Prêt corrigé.');
  });
  const sheet = openSheet({
    title: 'Corriger',
    content: h('div', { class: 'stack' },
      errors.el,
      h('div', { class: 'grid-2' },
        field('Personne', h('input', { class: 'input', type: 'text', value: form.person, maxlength: '40', onInput: (e) => { form.person = e.target.value; } })),
        field('Montant (FCFA)', amountInput(form.amount, (v) => { form.amount = v; }))),
      field('Échéance (facultatif)', h('input', { class: 'input', type: 'date', value: form.dueDate, onChange: (e) => { form.dueDate = e.target.value; } })),
      field('Note', h('input', { class: 'input', type: 'text', value: form.note, maxlength: '60', onInput: (e) => { form.note = e.target.value; } })),
      debt.affectsAccounts && h('p', { class: 'small muted' }, 'Changer le montant corrige aussi le mouvement de départ sur le compte.'),
      h('button', { class: 'btn primary block', type: 'button', onClick: save }, 'Enregistrer')),
  });
}

function openDetailSheet(ctx, debt) {
  const { store } = ctx;
  const st = debtStatus(debt, store.state.transactions, ctx.today());
  const dir = repaymentDirection(debt);
  const repayments = store.state.transactions.filter((t) => t.type === 'debt' && t.debtId === debt.id && t.direction === dir)
    .sort((a, b) => b.date.localeCompare(a.date));
  const sheet = openSheet({
    title: `${debt.direction === 'lent' ? 'Prêt à' : 'Emprunt à'} ${debt.person}`,
    content: h('div', { class: 'stack' },
      h('div', { class: 'kpis card' },
        h('div', {}, h('div', { class: 'k-label' }, 'Montant'), h('div', { class: 'k-value' }, money(debt.amount))),
        h('div', {}, h('div', { class: 'k-label' }, 'Remboursé'), h('div', { class: 'k-value' }, money(st.repaid))),
        h('div', {}, h('div', { class: 'k-label' }, 'Reste'), h('div', { class: 'k-value' }, money(st.remaining)))),
      h('p', { class: 'small muted' }, `Le ${formatDateShort(debt.date)}${debt.dueDate ? ` · échéance ${formatDateShort(debt.dueDate)}` : ''}${debt.note ? ` · ${debt.note}` : ''}${debt.affectsAccounts ? '' : ' · hors comptes'}`),
      repayments.length > 0 && h('div', { class: 'card tight' }, repayments.map((t) => h('div', { class: 'item', style: { cursor: 'default' } },
        h('span', { class: 'main' }, h('div', { class: 'title' }, formatDateShort(t.date)),
          h('div', { class: 'sub' }, store.accountsById.get(t.accountId) ? store.accountsById.get(t.accountId).name : '')),
        money(t.amount),
        h('button', {
          class: 'icon-btn', type: 'button', 'aria-label': `Supprimer le remboursement du ${formatDateShort(t.date)}`,
          onClick: async () => {
            const ok = await confirmSheet({
              title: 'Supprimer ce remboursement ?', confirmLabel: 'Supprimer', danger: true,
              message: `${formatAmount(t.amount)} FCFA du ${formatDateShort(t.date)} : le reste dû et le solde du compte seront recalculés.`,
            });
            if (!ok) return;
            await store.deleteDebtMovement(t.id);
            sheet.close();
            showToast('Remboursement supprimé.');
          },
        }, '🗑')))),
      !st.closed && h('button', { class: 'btn primary block', type: 'button', onClick: () => { sheet.close(); openRepaymentSheet(ctx, debt, st.remaining); } }, 'Ajouter un remboursement'),
      h('button', { class: 'btn secondary block', type: 'button', onClick: () => { sheet.close(); openEditSheet(ctx, debt); } }, '✏️ Corriger le prêt'),
      h('button', {
        class: 'btn ghost block', type: 'button',
        onClick: async () => {
          const ok = await confirmSheet({
            title: 'Supprimer ?', confirmLabel: 'Supprimer', danger: true,
            message: 'Le prêt/emprunt et tous ses mouvements sur vos comptes (sortie, entrée, remboursements) seront supprimés.',
          });
          if (!ok) return;
          await store.deleteDebt(debt.id);
          sheet.close();
          showToast('Supprimé.');
        },
      }, 'Supprimer')),
  });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const rows = s.debts.map((d) => ({ d, st: debtStatus(d, s.transactions, today) }));
  const open = rows.filter((r) => !r.st.closed).sort((a, b) => String(a.d.dueDate || '9999').localeCompare(String(b.d.dueDate || '9999')));
  const settled = rows.filter((r) => r.st.closed);
  const sum = debtSummary(s.debts, s.transactions);
  const row = ({ d, st }) => h('button', { class: 'item', type: 'button', onClick: () => openDetailSheet(ctx, d) },
    h('span', { class: 'emoji', 'aria-hidden': 'true' }, d.direction === 'lent' ? '↗️' : '↙️'),
    h('span', { class: 'main' }, h('div', { class: 'title' }, d.person),
      h('div', { class: 'sub' }, `${d.direction === 'lent' ? 'Prêté' : 'Emprunté'} le ${formatDateShort(d.date)}${d.dueDate ? ` · échéance ${formatDateShort(d.dueDate)}` : ''}`)),
    h('span', { class: 'end' }, money(st.remaining), st.overdue ? h('div', {}, h('span', { class: 'badge danger' }, 'En retard')) : null));
  return h('div', {},
    pageHead('Prêts & emprunts', {
      back: '#/plus',
      action: h('button', { class: 'btn primary', type: 'button', onClick: () => openCreateSheet(ctx) }, '+ Nouveau'),
    }),
    h('div', { class: 'card kpis', style: { gridTemplateColumns: '1fr 1fr' } },
      h('div', {}, h('div', { class: 'k-label' }, 'On me doit'), h('div', { class: 'k-value' }, money(sum.owedToMe, { colored: sum.owedToMe > 0 }))),
      h('div', {}, h('div', { class: 'k-label' }, 'Je dois'), h('div', { class: 'k-value' }, money(-sum.iOwe, { colored: sum.iOwe > 0 })))),
    open.length ? h('div', { class: 'card tight' }, open.map(row)) : emptyState('🤝', 'Aucun prêt ni emprunt en cours.'),
    h('p', { class: 'small muted' }, 'Prêter ou emprunter fait bouger le compte concerné, mais ne compte ni comme une dépense ni comme une entrée.'),
    settled.length > 0 && collapsible(`Soldés (${settled.length})`, settled.map(row)));
}
