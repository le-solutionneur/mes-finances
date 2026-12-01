// Savings goals as envelopes (spec §5.9).
import { h } from '../dom.js';
import { openSheet, confirmSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { createKeypad } from '../keypad.js';
import { pageHead, money, field, amountInput, errorBox, attempt, collapsible, emptyState, guard } from '../common.js';
import { goalProgress, reservedTotal } from '../../logic/goals.js';
import { formatDateShort } from '../../logic/dates.js';
import { formatAmount, parseAmount } from '../../logic/money.js';

function openGoalSheet(ctx, goal) {
  const { store } = ctx;
  const form = goal ? { ...goal, target: String(goal.target), deadline: goal.deadline || '' } : { name: '', emoji: '', target: '', deadline: '' };
  const errors = errorBox();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.saveGoal({ ...form, target: parseAmount(form.target) }));
    if (!r.ok) return;
    sheet.close();
    showToast(goal ? 'Objectif modifié.' : 'Objectif créé.');
  });
  const sheet = openSheet({
    title: goal ? goal.name : 'Nouvel objectif',
    content: h('div', { class: 'stack' },
      errors.el,
      h('div', { class: 'row-inline' },
        field('Emoji', h('input', { class: 'input emoji-input', type: 'text', value: form.emoji, maxlength: '8', placeholder: '🎯', onInput: (e) => { form.emoji = e.target.value; } })),
        field('Nom', h('input', { class: 'input', type: 'text', value: form.name, maxlength: '40', placeholder: 'Ex. Moto, rentrée scolaire', onInput: (e) => { form.name = e.target.value; } }))),
      h('div', { class: 'grid-2' },
        field('Montant visé (FCFA)', amountInput(form.target, (v) => { form.target = v; })),
        field('Échéance (facultatif)', h('input', { class: 'input', type: 'date', value: form.deadline, onChange: (e) => { form.deadline = e.target.value; } }))),
      h('button', { class: 'btn primary block', type: 'button', onClick: save }, goal ? 'Enregistrer' : "Créer l'objectif"),
      goal && h('button', {
        class: 'btn ghost block', type: 'button',
        onClick: async () => {
          const ok = await confirmSheet({ title: "Clôturer l'objectif ?", message: "L'enveloppe est libérée (l'argent redevient disponible) et l'objectif est archivé.", confirmLabel: 'Clôturer' });
          if (!ok) return;
          await store.closeGoal(goal.id);
          sheet.close();
          showToast('Objectif clôturé.');
        },
      }, "Clôturer l'objectif")),
  });
}

function openMoveSheet(ctx, goal, direction) {
  const { store } = ctx;
  let amount = '';
  let date = ctx.today();
  let note = '';
  const errors = errorBox();
  const display = h('div', { class: 'amount-display' });
  const show = () => display.replaceChildren(amount ? formatAmount(Number(amount)) : '0', h('span', { class: 'cur' }, 'FCFA'));
  show();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.addGoalMove(goal.id, direction, Number(amount || 0), date, note));
    if (!r.ok) return;
    sheet.close();
    showToast(direction === 'in' ? 'Montant mis de côté.' : 'Montant retiré.');
  });
  const sheet = openSheet({
    title: `${goal.emoji} ${direction === 'in' ? 'Mettre de côté' : 'Retirer'}`,
    content: h('div', { class: 'stack entry' },
      display, errors.el,
      h('div', { class: 'grid-2' },
        h('input', { class: 'input', type: 'date', value: date, max: ctx.today(), 'aria-label': 'Date', onChange: (e) => { date = e.target.value; } }),
        h('input', { class: 'input', type: 'text', placeholder: 'Note', maxlength: '60', onInput: (e) => { note = e.target.value; } })),
      createKeypad({ value: amount, onChange: (v) => { amount = v; show(); }, onSubmit: save })),
  });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const active = s.goals.filter((g) => !g.archived);
  const archived = s.goals.filter((g) => g.archived);
  const card = (g) => {
    const p = goalProgress(g, s.goalMoves, today);
    let plan = 'Sans échéance';
    if (p.achieved) plan = 'Objectif atteint 🎉';
    else if (p.overdue) plan = `Échéance dépassée (${formatDateShort(g.deadline)})`;
    else if (g.deadline) plan = `${formatAmount(p.monthlyNeeded)} FCFA par mois jusqu'au ${formatDateShort(g.deadline)}`;
    return h('div', { class: 'card stack' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        h('span', { style: { fontSize: '26px' }, 'aria-hidden': 'true' }, g.emoji),
        h('div', { style: { flex: '1', minWidth: '0' } }, h('div', { style: { fontWeight: '700' } }, g.name),
          h('div', { class: 'small muted' }, `${formatAmount(p.saved)} / ${formatAmount(g.target)} FCFA`)),
        p.achieved ? h('span', { class: 'badge ok' }, 'Atteint') : p.overdue ? h('span', { class: 'badge danger' }, 'En retard') : h('span', { class: 'badge' }, `${Math.round(p.ratio * 100)} %`),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Modifier ${g.name}`, onClick: () => openGoalSheet(ctx, g) }, '✏️')),
      h('div', { class: 'progress' }, h('div', { class: 'fill', style: { width: `${Math.round(p.ratio * 100)}%` } })),
      h('div', { class: 'small muted' }, p.achieved ? plan : h('span', {}, 'Reste ', money(p.remaining), ` · ${plan}`)),
      h('div', { class: 'row-buttons' },
        h('button', { class: 'btn secondary', type: 'button', onClick: () => openMoveSheet(ctx, g, 'out'), disabled: p.saved <= 0 }, 'Retirer'),
        h('button', { class: 'btn primary', type: 'button', onClick: () => openMoveSheet(ctx, g, 'in') }, 'Mettre de côté')));
  };
  return h('div', {},
    pageHead('Objectifs', {
      back: '#/plus',
      action: h('button', { class: 'btn primary', type: 'button', onClick: () => openGoalSheet(ctx, null) }, '+ Objectif'),
    }),
    active.length > 0 && h('div', { class: 'banner info' }, h('span', { 'aria-hidden': 'true' }, '🐷'),
      h('span', {}, 'Mis de côté : ', money(reservedTotal(s.goals, s.goalMoves)), '. Cet argent reste sur vos comptes, il est seulement réservé.')),
    active.length ? active.map(card) : emptyState('🐷', 'Aucun objectif. Créez-en un pour mettre de l\'argent de côté pour un projet.'),
    archived.length > 0 && collapsible(`Objectifs clôturés (${archived.length})`, archived.map((g) => h('div', { class: 'item', style: { cursor: 'default' } },
      h('span', { class: 'emoji', 'aria-hidden': 'true' }, g.emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, g.name), h('div', { class: 'sub' }, `${formatAmount(g.target)} FCFA visés`))))));
}
