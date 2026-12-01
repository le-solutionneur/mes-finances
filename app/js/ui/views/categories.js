// Categories (spec §5.4): two lists, add/edit, reorder, archive (Frais is protected).
import { h } from '../dom.js';
import { openSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { pageHead, field, errorBox, attempt, colorPicker, collapsible, segmented, activeCategories, guard } from '../common.js';

const COLORS = ['#43a047', '#fb8c00', '#6d4c41', '#fdd835', '#5e35b1', '#e53935', '#3949ab', '#d81b60', '#00897b', '#1e88e5', '#757575', '#8d6e63'];
let kind = 'expense';

function openCategorySheet(ctx, category) {
  const { store } = ctx;
  const form = category ? { ...category } : { name: '', kind, emoji: '', color: COLORS[0] };
  const errors = errorBox();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.saveCategory(form));
    if (!r.ok) return;
    sheet.close();
    showToast(category ? 'Catégorie modifiée.' : 'Catégorie créée.');
  });
  const content = h('div', { class: 'stack' },
    errors.el,
    h('div', { class: 'row-inline' },
      field('Emoji', h('input', { class: 'input emoji-input', type: 'text', value: form.emoji, maxlength: '8', placeholder: '🏷️', onInput: (e) => { form.emoji = e.target.value; } })),
      field('Nom', h('input', { class: 'input', type: 'text', value: form.name, maxlength: '40', onInput: (e) => { form.name = e.target.value; } }))),
    field('Couleur', colorPicker(COLORS, form.color, (c) => { form.color = c; })),
    h('button', { class: 'btn primary block', type: 'button', onClick: save }, category ? 'Enregistrer' : 'Créer la catégorie'),
    category && h('div', { class: 'row-buttons' },
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.reorder('categories', category.id, -1) }, '↑ Monter'),
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.reorder('categories', category.id, 1) }, '↓ Descendre')),
    category && !category.system && h('button', {
      class: 'btn ghost block', type: 'button',
      onClick: async () => {
        const r = await attempt(errors, () => store.archiveCategory(category.id));
        if (!r.ok) return;
        sheet.close();
        showToast('Catégorie archivée. Ses opérations sont conservées.');
      },
    }, 'Archiver la catégorie'),
    category && category.system && h('p', { class: 'small muted' }, 'Catégorie utilisée pour les frais de transfert : elle ne peut pas être archivée.'));
  const sheet = openSheet({ title: category ? category.name : 'Nouvelle catégorie', content });
}

export function render(ctx) {
  const { store } = ctx;
  const list = activeCategories(store.state, kind);
  const archived = store.state.categories.filter((c) => c.archived && c.kind === kind);
  return h('div', {},
    pageHead('Catégories', {
      back: '#/plus',
      action: h('button', { class: 'btn primary', type: 'button', onClick: () => openCategorySheet(ctx, null) }, '+ Catégorie'),
    }),
    h('div', { style: { marginBottom: '14px' } },
      segmented([{ value: 'expense', label: 'Dépenses' }, { value: 'income', label: 'Entrées' }], kind, (v) => { kind = v; ctx.refresh(); })),
    h('div', { class: 'card tight' }, list.map((c) => h('button', { class: 'item', type: 'button', onClick: () => openCategorySheet(ctx, c) },
      h('span', { class: 'emoji', 'aria-hidden': 'true', style: { boxShadow: `inset 0 -3px 0 ${c.color || 'transparent'}` } }, c.emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, c.name)),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')))),
    archived.length > 0 && collapsible(`Catégories archivées (${archived.length})`, archived.map((c) => h('div', { class: 'item', style: { cursor: 'default' } },
      h('span', { class: 'emoji', 'aria-hidden': 'true' }, c.emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, c.name)),
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.unarchive('categories', c.id) }, 'Réactiver')))));
}
