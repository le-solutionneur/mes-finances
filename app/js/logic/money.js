// Amounts are integers in FCFA. Formatting is done by hand so it never depends on the device locale.
export const MAX_AMOUNT = 999999999999;
const MAX_DIGITS = 12;
const THIN = ' ';
const NBSP = ' ';

export function formatAmount(n) {
  const value = Math.round(Number(n) || 0);
  const digits = String(Math.abs(value));
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += THIN;
    out += digits[i];
  }
  return value < 0 ? `-${out}` : out;
}

export function formatMoney(n) {
  return `${formatAmount(n)}${NBSP}FCFA`;
}

export function parseAmount(s) {
  const compact = String(s ?? '').replace(/[   ]/g, '');
  if (!/^\d+$/.test(compact)) return null;
  return Number(compact);
}

export function keypadPress(current, key) {
  const value = current || '';
  if (key === 'back') return value.slice(0, -1);
  if (!/^\d+$/.test(key)) return value;
  const next = (value + key).replace(/^0+/, '');
  return next.length > MAX_DIGITS ? value : next;
}
