// Accounts (spec §5.3): balances, add/edit, reorder, balance correction, archive.
import { h } from '../dom.js';
import { openSheet } from '../sheet.js';
import { showToast } from '../toast.js';
import {
  pageHead, money, field, amountInput, errorBox, attempt, colorPicker, collapsible, accountType, activeAccounts, emptyState, guard } from '../common.js';
import { ACCOUNT_TYPES, ACCOUNT_COLORS } from '../../data/defaults.js';
import { accountBalances } from '../../logic/balances.js';
import { formatDateShort } from '../../logic/dates.js';
import { formatAmount } from '../../logic/money.js';

const toInt = (v) => (v === '' || v === '-' ? 0 : Number(v));

function openAccountSheet(ctx, account) {
  const { store } = ctx;
  const today = ctx.today();
  const form = account
    ? { ...account, balance: String(account.initialBalance) }
    : { name: '', type: 'mobile', balance: '', startDate: today, color: ACCOUNT_COLORS[store.state.accounts.length % ACCOUNT_COLORS.length] };
  const errors = errorBox();
  const save = guard(async () => {
    const r = await attempt(errors, () => store.saveAccount({ ...form, initialBalance: toInt(form.balance) }));
    if (!r.ok) return;
    sheet.close();
    showToast(account ? 'Compte modifié.' : 'Compte créé.');
  });
  const content = h('div', { class: 'stack' },
    errors.el,
    field('Nom', h('input', { class: 'input', type: 'text', value: form.name, maxlength: '40', placeholder: 'Ex. MTN MoMo', onInput: (e) => { form.name = e.target.value; } })),
    field('Type', h('select', { class: 'input', onChange: (e) => { form.type = e.target.value; } },
      ACCOUNT_TYPES.map((t) => h('option', { value: t.value, selected: t.value === form.type }, `${t.emoji} ${t.label}`)))),
    h('div', { class: 'grid-2' },
      field('Solde de départ', amountInput(form.balance, (v) => { form.balance = v; }, { allowNegative: true })),
      field('Au', h('input', { class: 'input', type: 'date', value: form.startDate, max: today, onChange: (e) => { form.startDate = e.target.value; } }))),
    field('Couleur', colorPicker(ACCOUNT_COLORS, form.color, (c) => { form.color = c; })),
    h('button', { class: 'btn primary block', type: 'button', onClick: save }, account ? 'Enregistrer' : 'Créer le compte'),
    account && h('div', { class: 'row-buttons' },
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.reorder('accounts', account.id, -1) }, '↑ Monter'),
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.reorder('accounts', account.id, 1) }, '↓ Descendre')),
    account && h('button', {
      class: 'btn ghost block', type: 'button',
      onClick: async () => {
        const r = await attempt(errors, () => store.archiveAccount(account.id));
        if (!r.ok) return;
        sheet.close();
        showToast('Compte archivé.');
      },
    }, 'Archiver le compte'));
  const sheet = openSheet({ title: account ? account.name : 'Nouveau compte', content });
}

function openAdjustSheet(ctx, account, current) {
  const { store } = ctx;
  let real = '';
  const errors = errorBox();
  const gapEl = h('p', { class: 'muted' });
  const showGap = () => {
    if (real === '' || real === '-') {
      gapEl.textContent = 'Saisissez le solde que vous constatez réellement.';
      return;
    }
    const gap = Number(real) - current;
    gapEl.textContent = gap === 0 ? 'Aucun écart : rien à corriger.'
      : `Écart : ${gap > 0 ? '+' : '-'}${formatAmount(Math.abs(gap))} FCFA, enregistré comme « Correction de solde ».`;
  };
  showGap();
  const content = h('div', { class: 'stack' },
    h('p', {}, 'Solde calculé : ', money(current)),
    errors.el,
    field('Solde réel', amountInput(real, (v) => { real = v; showGap(); }, { allowNegative: true })),
    gapEl,
    h('button', {
      class: 'btn primary block', type: 'button',
      onClick: async () => {
        if (real === '' || real === '-') return errors.show('Saisissez le solde réel.');
        const r = await attempt(errors, () => store.adjustBalance(account.id, Number(real), ctx.today()));
        if (!r.ok) return;
        sheet.close();
        showToast(r.value ? 'Solde corrigé.' : 'Le solde était déjà juste.');
      },
    }, 'Corriger'));
  const sheet = openSheet({ title: `Corriger « ${account.name} »`, content });
}

export function render(ctx) {
  const { store } = ctx;
  const s = store.state;
  const balances = accountBalances(s.accounts, s.transactions);
  const active = activeAccounts(s);
  const archived = s.accounts.filter((a) => a.archived);
  const row = (a) => h('div', { class: 'item', style: { cursor: 'default' } },
    h('span', { class: 'emoji', 'aria-hidden': 'true', style: { boxShadow: `inset 0 -3px 0 ${a.color || 'transparent'}` } }, accountType(a).emoji),
    h('span', { class: 'main' }, h('div', { class: 'title' }, a.name),
      h('div', { class: 'sub' }, `${accountType(a).label} · suivi depuis le ${formatDateShort(a.startDate)}`)),
    h('span', { class: 'end' }, h('div', {}, money(balances.get(a.id), { colored: balances.get(a.id) < 0 })),
      h('div', { class: 'item-actions' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Corriger le solde de ${a.name}`, title: 'Corriger le solde', onClick: () => openAdjustSheet(ctx, a, balances.get(a.id)) }, '⚖️'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Modifier ${a.name}`, title: 'Modifier', onClick: () => openAccountSheet(ctx, a) }, '✏️'))));
  return h('div', {},
    pageHead('Comptes', {
      back: '#/plus',
      action: h('button', { class: 'btn primary', type: 'button', onClick: () => openAccountSheet(ctx, null) }, '+ Compte'),
    }),
    active.length ? h('div', { class: 'card tight' }, active.map(row)) : emptyState('👛', 'Aucun compte actif.'),
    h('p', { class: 'small muted' }, '⚖️ Corriger le solde : indiquez ce que vous avez réellement, l\'écart est enregistré automatiquement.'),
    archived.length > 0 && collapsible(`Comptes archivés (${archived.length})`, archived.map((a) => h('div', { class: 'item', style: { cursor: 'default' } },
      h('span', { class: 'emoji', 'aria-hidden': 'true' }, accountType(a).emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, a.name)),
      h('button', { class: 'btn secondary', type: 'button', onClick: () => store.unarchive('accounts', a.id) }, 'Réactiver')))));
}
