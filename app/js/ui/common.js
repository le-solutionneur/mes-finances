// Small building blocks shared by the views.
import { h } from './dom.js';
import { formatMoney } from '../logic/money.js';
import { addMonths, formatMonthFr } from '../logic/dates.js';
import { ACCOUNT_TYPES } from '../data/defaults.js';

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name), 'fr');

export function activeAccounts(state) {
  return state.accounts.filter((a) => !a.archived).sort(byOrder);
}

export function activeCategories(state, kind) {
  return state.categories.filter((c) => !c.archived && (!kind || c.kind === kind)).sort(byOrder);
}

export function accountType(a) {
  return ACCOUNT_TYPES.find((t) => t.value === a.type) || ACCOUNT_TYPES[ACCOUNT_TYPES.length - 1];
}

export function money(n, { signed = false, colored = false, className = '' } = {}) {
  const text = signed && n > 0 ? `+${formatMoney(n)}` : formatMoney(n);
  const cls = ['amount', className, colored && n < 0 ? 'neg' : '', colored && n > 0 ? 'pos' : ''].filter(Boolean).join(' ');
  return h('span', { class: cls }, text);
}

export function pageHead(title, { back, action } = {}) {
  return h('div', { class: 'page-head' },
    back && h('a', { class: 'icon-btn back-btn', href: back, 'aria-label': 'Retour' }, '‹'),
    h('h1', {}, title),
    action || null);
}

export function monthNav(ym, onChange) {
  return h('div', { class: 'month-nav' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mois précédent', onClick: () => onChange(addMonths(ym, -1)) }, '‹'),
    h('span', { class: 'label' }, formatMonthFr(ym)),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mois suivant', onClick: () => onChange(addMonths(ym, 1)) }, '›'));
}

export function emptyState(emoji, text, action) {
  return h('div', { class: 'empty' }, h('span', { class: 'big-emoji', 'aria-hidden': 'true' }, emoji), h('div', {}, text),
    action ? h('div', { style: { marginTop: '14px' } }, action) : null);
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', {}, label), control, hint ? h('small', { class: 'muted' }, hint) : null);
}

// Same look as field() but not a <label>: a label would forward clicks on its text to the first chip.
export function group(label, control, hint) {
  return h('div', { class: 'field', role: 'group', 'aria-label': label },
    h('span', {}, label), control, hint ? h('small', { class: 'muted' }, hint) : null);
}

export function segmented(options, value, onChange) {
  return h('div', { class: 'segmented', role: 'group' }, options.map((o) => h('button', {
    type: 'button', 'aria-pressed': String(o.value === value), onClick: () => onChange(o.value),
  }, o.label)));
}

export function chips(options, value, onChange, { line = false } = {}) {
  return h('div', { class: line ? 'chips line' : 'chips' }, options.map((o) => h('button', {
    class: 'chip', type: 'button', 'aria-pressed': String(o.value === value), onClick: () => onChange(o.value),
  }, o.label)));
}

export function colorPicker(colors, value, onPick) {
  const wrap = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Couleur' });
  const paint = (current) => wrap.replaceChildren(...colors.map((c) => h('button', {
    type: 'button', class: 'swatch', style: { background: c }, 'aria-label': c, 'aria-pressed': String(c === current),
    onClick: () => { onPick(c); paint(c); },
  })));
  paint(value);
  return wrap;
}

export function collapsible(title, children) {
  return h('details', { class: 'collapsible' }, h('summary', {}, title), h('div', { class: 'card tight' }, children));
}

// Text input that keeps digits only (used for amounts typed with the system keyboard).
export function amountInput(value, onInput, { placeholder = '0', allowNegative = false } = {}) {
  const input = h('input', {
    class: 'input num', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder, value: value ?? '',
  });
  input.addEventListener('input', () => {
    const neg = allowNegative && input.value.trim().startsWith('-');
    const digits = input.value.replace(/\D/g, '').slice(0, 12);
    input.value = (neg ? '-' : '') + digits;
    onInput(input.value);
  });
  return input;
}

// A <select> must show what its value really is: when the value is not offered, show « Choisir… ».
export function optionsWithCurrent(options, value) {
  return options.some((o) => String(o.value) === String(value)) ? options : [{ value: '', label: 'Choisir…' }, ...options];
}

// Wraps an async action so a second tap is ignored while the first one runs (no duplicate saves).
export function guard(action) {
  let running = false;
  return (...args) => {
    if (running) return undefined;
    running = true;
    let result;
    try {
      result = action(...args);
    } catch (e) {
      running = false;
      throw e;
    }
    return Promise.resolve(result).finally(() => { running = false; });
  };
}

export function errorBox() {
  const el = h('div', { class: 'form-error', role: 'alert', hidden: true });
  return {
    el,
    show(message) {
      el.textContent = message;
      el.hidden = !message;
    },
  };
}

// Runs an async store action; shows validation messages in the given error box instead of throwing.
export async function attempt(errors, action) {
  try {
    errors.show('');
    return { ok: true, value: await action() };
  } catch (e) {
    if (e && e.name === 'ValidationError') {
      errors.show(e.message);
      return { ok: false };
    }
    throw e;
  }
}
