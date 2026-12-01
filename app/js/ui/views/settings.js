// Settings (spec §5.14): theme, version, wipe.
import { h } from '../dom.js';
import { openSheet, confirmSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { pageHead, segmented, errorBox } from '../common.js';
import { APP_VERSION } from '../../version.js';

function openWipeSheet(ctx) {
  const { store } = ctx;
  let typed = '';
  const errors = errorBox();
  const sheet = openSheet({
    title: 'Dernière confirmation',
    content: h('div', { class: 'stack' },
      h('p', {}, 'Tapez EFFACER pour supprimer définitivement toutes les données de cet appareil.'),
      errors.el,
      h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'characters', onInput: (e) => { typed = e.target.value; } }),
      h('button', {
        class: 'btn danger block', type: 'button',
        onClick: async () => {
          if (typed.trim().toUpperCase() !== 'EFFACER') {
            errors.show('Tapez EFFACER pour confirmer.');
            return;
          }
          await store.wipe();
          await store.ensureDefaults();
          sheet.close();
          showToast('Toutes les données ont été effacées.');
          ctx.navigate('#/accueil');
        },
      }, 'Effacer définitivement')),
  });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const settings = s.meta.settings || {};
  const persisted = h('span', { class: 'muted' }, '…');
  if (navigator.storage && navigator.storage.persisted) {
    navigator.storage.persisted().then((p) => { persisted.textContent = p ? 'protégé' : 'non garanti (sauvegardez régulièrement)'; })
      .catch(() => { persisted.textContent = 'inconnu'; });
  } else {
    persisted.textContent = 'inconnu';
  }
  return h('div', {},
    pageHead('Réglages', { back: '#/plus' }),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Apparence'),
      segmented([{ value: 'auto', label: 'Automatique' }, { value: 'light', label: 'Clair' }, { value: 'dark', label: 'Sombre' }],
        settings.theme || 'auto', (v) => store.saveMeta('settings', { ...settings, theme: v }))),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Données'),
      h('p', {}, `${s.accounts.length} compte${s.accounts.length > 1 ? 's' : ''}, ${s.transactions.length} opération${s.transactions.length > 1 ? 's' : ''}, stockées uniquement sur cet appareil.`),
      h('p', { class: 'small' }, 'Stockage : ', persisted),
      h('a', { class: 'btn secondary block', href: '#/plus/sauvegarde' }, 'Sauvegarde & export')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Zone sensible'),
      h('button', {
        class: 'btn ghost block', type: 'button', style: { color: 'var(--danger)', borderColor: 'var(--danger)' },
        onClick: async () => {
          const ok = await confirmSheet({
            title: 'Effacer toutes les données ?', danger: true, confirmLabel: 'Continuer',
            message: 'Comptes, opérations, budgets, objectifs, prêts : tout sera supprimé de cet appareil. Pensez à sauvegarder avant.',
          });
          if (ok) openWipeSheet(ctx);
        },
      }, 'Effacer toutes les données')),
    h('p', { class: 'small muted', style: { textAlign: 'center' } }, `Mes Finances · version ${APP_VERSION}`));
}
