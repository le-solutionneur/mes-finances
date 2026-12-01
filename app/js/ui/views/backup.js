// Backup, restore and Excel export (spec §5.12).
import { h } from '../dom.js';
import { openSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import { pageHead, chips, errorBox } from '../common.js';
import { buildBackup, parseBackupText, backupFileName } from '../../io/backup.js';
import { workbookSheets, saveFile } from '../../io/export.js';
import { buildXlsx } from '../../io/xlsx.js';
import { nowIso } from '../../logic/ids.js';
import { dateOfIso, formatDateFr, monthOf, monthRange, daysBetween } from '../../logic/dates.js';

let period = 'month';

async function backupNow(ctx) {
  const { store } = ctx;
  const json = JSON.stringify(buildBackup(store.state, nowIso()), null, 1);
  const result = await saveFile(new Blob([json], { type: 'application/json' }), backupFileName(ctx.today()));
  if (result === 'cancelled') return;
  await store.saveMeta('lastBackupAt', nowIso());
  showToast('Sauvegarde créée.');
}

function previewRestore(ctx, parsed) {
  const { store } = ctx;
  const { summary } = parsed;
  const when = summary.exportedAt ? formatDateFr(dateOfIso(summary.exportedAt)) : 'date inconnue';
  const sheet = openSheet({
    title: 'Restaurer cette sauvegarde ?',
    content: h('div', { class: 'stack' },
      h('p', {}, `Sauvegarde du ${when} — ${summary.accounts} compte${summary.accounts > 1 ? 's' : ''}, ${summary.transactions} opération${summary.transactions > 1 ? 's' : ''}.`),
      h('div', { class: 'banner warn' }, h('span', { 'aria-hidden': 'true' }, '⚠️'), h('span', {}, 'Toutes vos données actuelles seront remplacées.')),
      h('div', { class: 'row-buttons' },
        h('button', { class: 'btn secondary', type: 'button', onClick: () => sheet.close() }, 'Annuler'),
        h('button', {
          class: 'btn danger', type: 'button',
          onClick: async () => {
            await store.replaceAll(parsed.data);
            sheet.close();
            showToast('Données restaurées.');
            ctx.navigate('#/accueil');
          },
        }, 'Restaurer'))),
  });
}

async function exportExcel(ctx) {
  const { store } = ctx;
  const today = ctx.today();
  const current = monthOf(today);
  let range = null;
  if (period === 'month') range = monthRange(current);
  if (period === 'year') range = { start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31` };
  const sheets = workbookSheets(store.state, range && { from: range.start, to: range.end }, { budgetMonth: current, today });
  const bytes = buildXlsx(sheets);
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const result = await saveFile(blob, `mes-finances-${today}.xlsx`);
  if (result !== 'cancelled') showToast('Export Excel créé.');
}

// Hidden file input: reads the chosen backup, shows errors in `errors`, previews a valid one.
export function restoreInput(ctx, errors) {
  return h('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    onChange: async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const parsed = parseBackupText(await file.text());
      if (!parsed.ok) {
        errors.show(parsed.error);
        return;
      }
      errors.show('');
      previewRestore(ctx, parsed);
    },
  });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const today = ctx.today();
  const last = s.meta.lastBackupAt ? dateOfIso(s.meta.lastBackupAt) : null;
  const errors = errorBox();
  const fileInput = restoreInput(ctx, errors);
  const lastText = last
    ? `Dernière sauvegarde : ${formatDateFr(last)}${daysBetween(last, today) > 7 ? ' (il y a plus de 7 jours)' : ''}.`
    : 'Aucune sauvegarde pour le moment.';

  return h('div', {},
    pageHead('Sauvegarde & export', { back: '#/plus' }),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Sauvegarder'),
      h('p', {}, lastText),
      h('p', { class: 'small muted' }, 'Vos données ne sont que sur cet appareil. Sauvegardez régulièrement : sur iPhone, choisissez '
        + '« Enregistrer dans Fichiers » (iCloud Drive) dans le menu de partage.'),
      h('button', { class: 'btn primary block', type: 'button', onClick: () => backupNow(ctx) }, '💾 Sauvegarder maintenant')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Restaurer'),
      h('p', { class: 'small muted' }, 'Pour passer du téléphone au PC (ou l\'inverse) : sauvegardez sur l\'un, restaurez sur l\'autre. '
        + 'Le téléphone reste la référence.'),
      errors.el,
      fileInput,
      h('button', { class: 'btn secondary block', type: 'button', onClick: () => fileInput.click() }, 'Choisir un fichier de sauvegarde')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Exporter vers Excel'),
      chips([{ value: 'month', label: 'Ce mois-ci' }, { value: 'year', label: 'Cette année' }, { value: 'all', label: 'Tout' }],
        period, (v) => { period = v; ctx.refresh(); }),
      h('p', { class: 'small muted' }, 'Feuilles : opérations de la période, comptes, budgets du mois, objectifs, prêts et emprunts.'),
      h('button', { class: 'btn secondary block', type: 'button', onClick: () => exportExcel(ctx) }, '📊 Exporter (.xlsx)')));
}
