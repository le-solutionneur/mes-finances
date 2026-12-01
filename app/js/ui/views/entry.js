// Quick entry sheet (spec §5.2): + → amount → category → Valider.
import { h } from '../dom.js';
import { openSheet, confirmSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { createKeypad } from '../keypad.js';
import {
  activeAccounts, activeCategories, accountType, segmented, chips, field, group, amountInput, errorBox, attempt, emptyState, money, guard,
} from '../common.js';
import { formatAmount, parseAmount } from '../../logic/money.js';
import { addDays, formatDateFr } from '../../logic/dates.js';
import { topCategories } from '../../logic/stats.js';

const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

export function defaultAccountId(state, type) {
  const active = activeAccounts(state);
  // Transfer fees are written by the app, not chosen by the user: they must not steer the default.
  const last = state.transactions.filter((t) => t.type === type && !t.linkedId).sort(newest)[0];
  if (last && active.some((a) => a.id === last.accountId)) return last.accountId;
  return active[0] ? active[0].id : undefined;
}

export function defaultTransferAccounts(state) {
  const active = activeAccounts(state);
  const ids = new Set(active.map((a) => a.id));
  const last = state.transactions.filter((t) => t.type === 'transfer').sort(newest)[0];
  if (last && ids.has(last.accountId) && ids.has(last.toAccountId)) return { from: last.accountId, to: last.toAccountId };
  return { from: active[0] ? active[0].id : undefined, to: active[1] ? active[1].id : undefined };
}

export function entryToInput(form) {
  const note = String(form.note || '').trim();
  const amount = parseAmount(form.amount);
  if (form.type === 'transfer') {
    return { fromId: form.accountId, toId: form.toAccountId, amount, fee: parseAmount(form.fee) || 0, date: form.date, note };
  }
  return { type: form.type, amount, accountId: form.accountId, categoryId: form.categoryId, date: form.date, note };
}

function newForm(state, type, today) {
  const form = { type, amount: '', accountId: undefined, toAccountId: undefined, categoryId: undefined, date: today, note: '', fee: '' };
  if (type === 'transfer') {
    const { from, to } = defaultTransferAccounts(state);
    form.accountId = from;
    form.toAccountId = to;
  } else {
    form.accountId = defaultAccountId(state, type);
  }
  return form;
}

function formFromTx(tx, state) {
  const fee = tx.linkedId ? state.transactions.find((t) => t.id === tx.linkedId) : undefined;
  return {
    type: tx.type, amount: String(tx.amount), accountId: tx.accountId, toAccountId: tx.toAccountId, categoryId: tx.categoryId,
    date: tx.date, note: tx.note || '', fee: fee ? String(fee.amount) : '',
  };
}

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Dépense' },
  { value: 'income', label: 'Entrée' },
  { value: 'transfer', label: 'Transfert' },
];

// Adjustments and loan movements are not edited here: show what they are, and how to act on them.
function openDetailSheet(ctx, tx) {
  const { store } = ctx;
  const account = store.accountsById.get(tx.accountId);
  const signed = tx.direction === 'in' ? tx.amount : -tx.amount;
  const isDebt = tx.type === 'debt';
  const sheet = openSheet({
    title: isDebt ? 'Mouvement de prêt' : 'Correction de solde',
    content: h('div', { class: 'stack' },
      h('div', { class: 'amount-display' }, money(signed, { signed: true, colored: true })),
      h('p', { class: 'muted' }, `${account ? account.name : ''} · ${formatDateFr(tx.date)}${tx.note ? ` · ${tx.note}` : ''}`),
      isDebt
        ? h('a', { class: 'btn primary block', href: '#/plus/prets', onClick: () => sheet.close() }, 'Gérer dans Prêts & emprunts')
        : h('button', {
          class: 'btn danger block', type: 'button',
          onClick: async () => {
            if (!(await confirmSheet({ title: 'Supprimer la correction ?', message: 'Le solde du compte sera recalculé sans elle.', confirmLabel: 'Supprimer', danger: true }))) return;
            await store.deleteTransaction(tx.id);
            sheet.close();
            showToast('Correction supprimée.');
          },
        }, 'Supprimer')),
  });
}

export function openEntrySheet(ctx, { type = 'expense', tx } = {}) {
  const { store } = ctx;
  const state = store.state;
  let editing = tx || null;
  if (editing && editing.type === 'expense' && editing.linkedId) {
    const parent = state.transactions.find((t) => t.id === editing.linkedId && t.type === 'transfer');
    if (parent) editing = parent;
  }
  if (editing && (editing.type === 'adjustment' || editing.type === 'debt')) {
    openDetailSheet(ctx, editing);
    return;
  }

  const today = ctx.today();
  const accounts = activeAccounts(state);
  if (!accounts.length && !editing) {
    const s = openSheet({
      title: 'Nouvelle opération',
      content: emptyState('👛', "Créez d'abord un compte pour saisir des opérations.",
        h('a', { class: 'btn primary', href: '#/plus/comptes', onClick: () => s.close() }, 'Créer un compte')),
    });
    return;
  }

  const form = editing ? formFromTx(editing, state) : newForm(state, type, today);
  let showAllCategories = false;
  const errors = errorBox();
  const amountEl = h('div', { class: 'amount-display', 'aria-live': 'polite' });
  const typeEl = h('div');
  const bodyEl = h('div', { class: 'stack' });
  const dateEl = h('div');
  const noteInput = h('input', {
    class: 'input', type: 'text', placeholder: 'Note (facultatif)', maxlength: '120', value: form.note,
    onInput: (e) => { form.note = e.target.value; },
  });

  function renderAmount() {
    amountEl.classList.toggle('placeholder', !form.amount);
    amountEl.replaceChildren(form.amount ? formatAmount(Number(form.amount)) : '0', h('span', { class: 'cur' }, 'FCFA'));
  }

  function setType(t) {
    if (t === form.type) return;
    Object.assign(form, newForm(state, t, form.date), { amount: form.amount, note: form.note });
    showAllCategories = false;
    renderAll();
  }

  function renderType() {
    if (editing && editing.type === 'transfer') {
      typeEl.replaceChildren();
      return;
    }
    const options = editing ? TYPE_OPTIONS.slice(0, 2) : TYPE_OPTIONS;
    typeEl.replaceChildren(segmented(options, form.type, setType));
  }

  function accountChips(value, onPick) {
    return chips(accounts.map((a) => ({ value: a.id, label: `${accountType(a).emoji} ${a.name}` })), value, onPick, { line: true });
  }

  function categoryGrid() {
    const all = activeCategories(state, form.type);
    let list = all;
    const visible = all.length > 8 ? 7 : 8; // two rows of four, the last cell opens the full list
    if (!showAllCategories) {
      const top = topCategories(state.transactions, form.type, store.categoriesById, today, visible);
      const ids = [...top];
      for (const c of all) if (ids.length < visible && !ids.includes(c.id)) ids.push(c.id);
      if (form.categoryId && !ids.includes(form.categoryId)) ids[ids.length - 1] = form.categoryId;
      list = ids.map((id) => all.find((c) => c.id === id)).filter(Boolean);
    }
    const cells = list.map((c) => h('button', {
      class: 'cat', type: 'button', 'aria-pressed': String(c.id === form.categoryId),
      onClick: () => {
        form.categoryId = c.id;
        for (const b of bodyEl.querySelectorAll('.cat[data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === c.id));
      },
      dataset: { id: c.id },
    }, h('span', { class: 'e', 'aria-hidden': 'true' }, c.emoji), h('span', { class: 'l' }, c.name)));
    if (all.length > 8) {
      cells.push(h('button', {
        class: 'cat', type: 'button', onClick: () => { showAllCategories = !showAllCategories; renderBody(); },
      }, h('span', { class: 'e', 'aria-hidden': 'true' }, showAllCategories ? '▴' : '⋯'), h('span', { class: 'l' }, showAllCategories ? 'Moins' : 'Toutes')));
    }
    return h('div', { class: 'cat-grid' }, cells);
  }

  function renderBody() {
    if (form.type === 'transfer') {
      bodyEl.replaceChildren(
        group('De', accountChips(form.accountId, (id) => { form.accountId = id; renderBody(); })),
        group('Vers', accountChips(form.toAccountId, (id) => { form.toAccountId = id; renderBody(); })),
        field('Frais (facultatif)', amountInput(form.fee, (v) => { form.fee = v; }), 'Ex. frais de retrait Mobile Money, comptés en dépense « Frais ».'),
      );
    } else {
      bodyEl.replaceChildren(
        categoryGrid(),
        accountChips(form.accountId, (id) => { form.accountId = id; renderBody(); }),
      );
    }
  }

  let showNote = !!form.note;
  function renderDate() {
    const yesterday = addDays(today, -1);
    const which = form.date === today ? 'today' : form.date === yesterday ? 'yesterday' : 'other';
    const pick = (v) => {
      if (v === 'note') {
        showNote = !showNote;
        renderDate();
        if (showNote) noteInput.focus();
        return;
      }
      if (v === 'today') form.date = today;
      else if (v === 'yesterday') form.date = yesterday;
      else if (which !== 'other') form.date = addDays(today, -2);
      renderDate();
    };
    const dateInput = which === 'other' && h('input', {
      class: 'input', type: 'date', value: form.date, max: today, 'aria-label': "Date de l'opération",
      onChange: (e) => { if (e.target.value) form.date = e.target.value; },
    });
    const row = chips([
      { value: 'today', label: "Aujourd'hui" }, { value: 'yesterday', label: 'Hier' }, { value: 'other', label: 'Autre date' },
      { value: 'note', label: showNote ? '📝 Note ✓' : '📝 Note' },
    ], which, pick, { line: true });
    dateEl.replaceChildren(h('div', { class: 'stack' }, row, dateInput || null, showNote ? noteInput : null));
  }

  function renderAll() {
    renderType();
    renderAmount();
    renderBody();
    renderDate();
    errors.show('');
  }

  const keypad = createKeypad({ value: form.amount, onChange: (v) => { form.amount = v; renderAmount(); }, onSubmit: () => save() });

  // guard: a second tap on « Valider » while saving is ignored (no duplicate operation).
  const save = guard(async () => {
    const input = entryToInput(form);
    const result = await attempt(errors, async () => {
      if (form.type === 'transfer') {
        return editing ? (await store.updateTransfer(editing.id, input)).transfer : (await store.addTransfer(input)).transfer;
      }
      return editing ? store.updateTransaction(editing.id, input) : store.addTransaction(input);
    });
    if (!result.ok) {
      errors.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    sheet.close();
    if (editing) showToast('Opération modifiée.');
    else showToast('Enregistré.', { actionLabel: 'Annuler', onAction: () => store.deleteTransaction(result.value.id) });
  });

  async function remove() {
    const ok = await confirmSheet({
      title: "Supprimer l'opération ?", message: editing.linkedId ? 'Les frais liés à ce transfert seront supprimés aussi.' : 'Cette action est définitive.',
      confirmLabel: 'Supprimer', danger: true,
    });
    if (!ok) return;
    await store.deleteTransaction(editing.id);
    sheet.close();
    showToast('Opération supprimée.');
  }

  const onKey = (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (/^\d$/.test(e.key)) keypad.press(e.key);
    else if (e.key === 'Backspace') keypad.press('back');
    else if (e.key === 'Enter') save();
    else return;
    e.preventDefault();
  };

  renderAll();
  const content = h('div', { class: 'stack entry' },
    typeEl, amountEl, errors.el, bodyEl, dateEl, keypad,
    editing && h('button', { class: 'btn ghost block', type: 'button', onClick: remove }, 'Supprimer'));
  const sheet = openSheet({
    title: editing ? "Modifier l'opération" : 'Nouvelle opération',
    content,
    onClose: () => document.removeEventListener('keydown', onKey),
  });
  document.addEventListener('keydown', onKey);
}
