// First launch (spec §5.1): welcome → accounts with their current balance → categories → home.
import { h } from '../dom.js';
import { field, amountInput, errorBox, activeCategories } from '../common.js';
import { restoreInput } from './backup.js';
import { ACCOUNT_TYPES, ACCOUNT_COLORS } from '../../data/defaults.js';
import { parseAmount } from '../../logic/money.js';
import { isValidISODate } from '../../logic/dates.js';

let ob = null;

function start(ctx) {
  return { step: 0, rows: [{ name: 'Espèces', type: 'cash', balance: '', startDate: ctx.today() }], error: '' };
}

async function createAccounts(ctx, rows) {
  let order = ctx.store.state.accounts.length;
  for (const r of rows) {
    await ctx.store.upsert('accounts', {
      name: r.name.trim(), type: r.type, initialBalance: parseAmount(r.balance) || 0, startDate: r.startDate,
      color: ACCOUNT_COLORS[order % ACCOUNT_COLORS.length], order, archived: false,
    });
    order += 1;
  }
}

async function finish(ctx) {
  ob = null;
  await ctx.store.saveMeta('onboardingDone', true);
  ctx.navigate('#/accueil');
}

async function skip(ctx) {
  if (!ctx.store.state.accounts.length) {
    await createAccounts(ctx, [{ name: 'Espèces', type: 'cash', balance: '0', startDate: ctx.today() }]);
  }
  await finish(ctx);
}

function go(ctx, step) {
  ob.step = step;
  ctx.refresh();
}

function welcome(ctx) {
  const errors = errorBox();
  const fileInput = restoreInput(ctx, errors);
  return h('div', { class: 'stack', style: { paddingTop: '8vh' } },
    h('div', { style: { fontSize: '56px', textAlign: 'center' }, 'aria-hidden': 'true' }, '💰'),
    h('h1', { style: { textAlign: 'center' } }, 'Bienvenue dans Mes Finances'),
    h('p', { class: 'muted', style: { textAlign: 'center' } },
      'Notez vos dépenses et vos entrées en quelques secondes, et sachez toujours où vous en êtes. '
      + 'Vos données restent sur cet appareil.'),
    h('button', { class: 'btn primary block', type: 'button', onClick: () => go(ctx, 1) }, 'Commencer'),
    errors.el,
    fileInput,
    h('button', { class: 'btn secondary block', type: 'button', onClick: () => fileInput.click() }, "J'ai une sauvegarde à restaurer"),
    h('button', { class: 'btn ghost block', type: 'button', onClick: () => skip(ctx) }, 'Passer'));
}

function accountsStep(ctx) {
  const errors = errorBox();
  errors.show(ob.error);
  const rowEl = (r, i) => h('div', { class: 'card stack' },
    field('Nom du compte', h('input', {
      class: 'input', type: 'text', value: r.name, placeholder: 'Ex. Orange Money', maxlength: '40',
      onInput: (e) => { r.name = e.target.value; },
    })),
    field('Type', h('select', { class: 'input', onChange: (e) => { r.type = e.target.value; } },
      ACCOUNT_TYPES.map((t) => h('option', { value: t.value, selected: t.value === r.type }, `${t.emoji} ${t.label}`)))),
    h('div', { class: 'grid-2' },
      field('Solde actuel (FCFA)', amountInput(r.balance, (v) => { r.balance = v; })),
      field('À la date du', h('input', {
        class: 'input', type: 'date', value: r.startDate, max: ctx.today(), onChange: (e) => { r.startDate = e.target.value; },
      }))),
    ob.rows.length > 1 && h('button', {
      class: 'link-btn', type: 'button', onClick: () => { ob.rows.splice(i, 1); ctx.refresh(); },
    }, 'Retirer ce compte'));

  const next = () => {
    const rows = ob.rows.filter((r) => r.name.trim() || r.balance);
    if (!rows.length) ob.error = 'Ajoutez au moins un compte.';
    else if (rows.some((r) => !r.name.trim())) ob.error = 'Donnez un nom à chaque compte.';
    else if (rows.some((r) => !isValidISODate(r.startDate) || r.startDate > ctx.today())) ob.error = 'Vérifiez les dates.';
    else {
      ob.error = '';
      ob.rows = rows;
      ob.step = 2;
    }
    ctx.refresh();
  };

  return h('div', { class: 'stack' },
    h('h1', {}, 'Vos comptes'),
    h('p', { class: 'muted' }, 'Espèces, Mobile Money, banque… Indiquez ce que vous avez sur chacun aujourd\'hui. '
      + 'Les opérations plus anciennes ne seront pas à saisir : elles sont déjà comprises dans ce solde.'),
    errors.el,
    ob.rows.map(rowEl),
    h('button', {
      class: 'btn ghost block', type: 'button',
      onClick: () => { ob.rows.push({ name: '', type: 'mobile', balance: '', startDate: ctx.today() }); ctx.refresh(); },
    }, '+ Ajouter un compte'),
    h('button', { class: 'btn primary block', type: 'button', onClick: next }, 'Continuer'));
}

function categoriesStep(ctx) {
  const state = ctx.store.state;
  const list = (kind) => h('div', { class: 'chips' }, activeCategories(state, kind).map((c) => h('span', { class: 'chip' }, `${c.emoji} ${c.name}`)));
  const done = async (e) => {
    e.target.disabled = true;
    await createAccounts(ctx, ob.rows);
    await finish(ctx);
  };
  return h('div', { class: 'stack' },
    h('h1', {}, 'Vos catégories'),
    h('p', { class: 'muted' }, 'Voici les catégories proposées. Vous pourrez les modifier à tout moment dans Plus → Catégories.'),
    h('h3', {}, 'Dépenses'), list('expense'),
    h('h3', {}, 'Entrées'), list('income'),
    h('button', { class: 'btn primary block', type: 'button', onClick: done }, 'Garder ces catégories et commencer'),
    h('button', { class: 'btn ghost block', type: 'button', onClick: () => go(ctx, 1) }, 'Retour'));
}

export function render(ctx) {
  if (!ob) ob = start(ctx);
  return [welcome, accountsStep, categoriesStep][ob.step](ctx);
}
