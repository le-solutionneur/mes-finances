// Recurring operations (spec §5.8): list, add/edit, pause, delete.
import { h } from '../dom.js';
import { openSheet, confirmSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import {
  pageHead, money, field, segmented, amountInput, errorBox, attempt, activeAccounts, activeCategories, emptyState, optionsWithCurrent, guard,
} from '../common.js';
import { describeRule, nextOccurrence } from '../../logic/recurring.js';
import { formatDateShort, weekdayOf, DAY_NAMES, MONTH_NAMES } from '../../logic/dates.js';
import { parseAmount } from '../../logic/money.js';

function label(store, rule) {
  if (rule.note) return rule.note;
  if (rule.type === 'transfer') return 'Transfert';
  const c = store.categoriesById.get(rule.categoryId);
  return c ? c.name : 'Opération';
}

// The select always shows its real value (« Choisir… » when it points to an archived account or category).
const select = (value, options, onChange) => h('select', { class: 'input', onChange: (e) => onChange(e.target.value) },
  optionsWithCurrent(options, value).map((o) => h('option', { value: o.value, selected: String(o.value) === String(value ?? '') }, o.label)));

// Fields of the other frequencies get a sensible value, so switching frequency never leaves one undefined.
export function withFrequencyDefaults(form, today) {
  return {
    ...form,
    day: form.day ?? Number(today.slice(8, 10)),
    weekday: form.weekday ?? weekdayOf(today),
    month: form.month ?? Number(today.slice(5, 7)),
  };
}

function openRuleSheet(ctx, rule) {
  const { store } = ctx;
  const today = ctx.today();
  const accounts = activeAccounts(store.state);
  const form = rule
    ? withFrequencyDefaults({ ...rule, amount: String(rule.amount), endDate: rule.endDate || '' }, today)
    : {
      type: 'expense', amount: '', accountId: accounts[0] && accounts[0].id, toAccountId: accounts[1] && accounts[1].id,
      categoryId: '', note: '', freq: 'monthly', day: Number(today.slice(8, 10)), weekday: weekdayOf(today),
      month: Number(today.slice(5, 7)), startDate: today, endDate: '',
    };
  const errors = errorBox();
  const days = Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));

  const save = guard(async () => {
    const r = await attempt(errors, () => store.saveRecurring({
      ...form, amount: parseAmount(form.amount), day: Number(form.day), weekday: Number(form.weekday), month: Number(form.month),
    }));
    if (!r.ok) return;
    sheet.close();
    showToast(rule ? 'Opération récurrente modifiée.' : 'Opération récurrente créée.');
  });

  function build() {
    const categories = form.type === 'transfer' ? [] : activeCategories(store.state, form.type);
    const accountOptions = accounts.map((a) => ({ value: a.id, label: a.name }));
    return h('div', { class: 'stack' },
      segmented([{ value: 'expense', label: 'Dépense' }, { value: 'income', label: 'Entrée' }, { value: 'transfer', label: 'Transfert' }],
        form.type, (v) => { form.type = v; form.categoryId = ''; sheet.setContent(build()); }),
      errors.el,
      h('div', { class: 'grid-2' },
        field('Montant (FCFA)', amountInput(form.amount, (v) => { form.amount = v; })),
        field('Libellé', h('input', { class: 'input', type: 'text', value: form.note, placeholder: 'Ex. Loyer', maxlength: '60', onInput: (e) => { form.note = e.target.value; } }))),
      form.type === 'transfer'
        ? h('div', { class: 'grid-2' },
          field('De', select(form.accountId, accountOptions, (v) => { form.accountId = v; })),
          field('Vers', select(form.toAccountId, accountOptions, (v) => { form.toAccountId = v; })))
        : h('div', { class: 'grid-2' },
          field('Compte', select(form.accountId, accountOptions, (v) => { form.accountId = v; })),
          field('Catégorie', select(form.categoryId, categories.map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` })),
            (v) => { form.categoryId = v; }))),
      field('Fréquence', select(form.freq, [{ value: 'monthly', label: 'Tous les mois' }, { value: 'weekly', label: 'Toutes les semaines' },
        { value: 'yearly', label: 'Tous les ans' }], (v) => { form.freq = v; sheet.setContent(build()); })),
      form.freq === 'monthly' && field('Jour du mois', select(form.day, days, (v) => { form.day = Number(v); }),
        'Si le mois est plus court, le dernier jour du mois est utilisé.'),
      form.freq === 'weekly' && field('Jour', select(form.weekday, DAY_NAMES.map((d, i) => ({ value: i + 1, label: d })), (v) => { form.weekday = Number(v); })),
      form.freq === 'yearly' && h('div', { class: 'grid-2' },
        field('Jour', select(form.day, days, (v) => { form.day = Number(v); })),
        field('Mois', select(form.month, MONTH_NAMES.map((m, i) => ({ value: i + 1, label: m })), (v) => { form.month = Number(v); }))),
      h('div', { class: 'grid-2' },
        field('À partir du', h('input', { class: 'input', type: 'date', value: form.startDate, onChange: (e) => { form.startDate = e.target.value; } })),
        field("Jusqu'au (facultatif)", h('input', { class: 'input', type: 'date', value: form.endDate, onChange: (e) => { form.endDate = e.target.value; } }))),
      h('p', { class: 'small muted' }, 'À chaque échéance, l\'opération vous est proposée sur l\'accueil : rien n\'est enregistré sans votre confirmation.'),
      h('button', { class: 'btn primary block', type: 'button', onClick: save }, rule ? 'Enregistrer' : 'Créer'),
      rule && h('button', {
        class: 'btn secondary block', type: 'button',
        onClick: async () => {
          const r = await attempt(errors, () => store.setRuleActive(rule.id, !rule.active));
          if (!r.ok) return;
          sheet.close();
          showToast(rule.active ? 'Mise en pause.' : 'Reprise.');
        },
      }, rule.active ? '⏸ Mettre en pause' : '▶ Reprendre'),
      rule && h('button', {
        class: 'btn ghost block', type: 'button',
        onClick: async () => {
          const ok = await confirmSheet({ title: 'Supprimer cette opération récurrente ?', message: 'Les opérations déjà enregistrées sont conservées.', confirmLabel: 'Supprimer', danger: true });
          if (!ok) return;
          await store.deleteRecurring(rule.id);
          sheet.close();
          showToast('Opération récurrente supprimée.');
        },
      }, 'Supprimer'));
  }

  const sheet = openSheet({ title: rule ? label(store, rule) : 'Nouvelle opération récurrente', content: h('div') });
  sheet.setContent(build());
}

export function render(ctx) {
  const { store } = ctx;
  const today = ctx.today();
  const rules = store.state.recurring
    .map((r) => ({ r, next: nextOccurrence(r, today) }))
    .sort((a, b) => Number(b.r.active) - Number(a.r.active) || String(a.next || '9999').localeCompare(String(b.next || '9999')));
  const accounts = store.accountsById;
  return h('div', {},
    pageHead('Récurrentes', {
      back: '#/plus',
      action: h('button', { class: 'btn primary', type: 'button', onClick: () => openRuleSheet(ctx, null) }, '+ Récurrente'),
    }),
    rules.length ? h('div', { class: 'card tight' }, rules.map(({ r, next }) => {
      const c = r.categoryId ? store.categoriesById.get(r.categoryId) : null;
      const acc = accounts.get(r.accountId);
      const when = !r.active ? 'en pause' : next ? `prochaine : ${formatDateShort(next)}` : 'terminée';
      return h('button', { class: 'item', type: 'button', onClick: () => openRuleSheet(ctx, r), style: { opacity: r.active ? 1 : 0.6 } },
        h('span', { class: 'emoji', 'aria-hidden': 'true' }, r.type === 'transfer' ? '⇄' : c ? c.emoji : '🔁'),
        h('span', { class: 'main' }, h('div', { class: 'title' }, label(store, r)),
          h('div', { class: 'sub' }, `${describeRule(r)} · ${acc ? acc.name : '?'} · ${when}`)),
        h('span', { class: 'end' }, money(r.type === 'expense' ? -r.amount : r.amount, { signed: r.type !== 'transfer', colored: r.type !== 'transfer' })));
    })) : emptyState('🔁', 'Aucune opération récurrente. Ajoutez votre loyer, votre salaire ou vos abonnements pour ne plus les ressaisir.'));
}
