// Amounts are integers in FCFA. Formatting is done by hand so it never depends on the device locale.
export const MAX_AMOUNT = 999999999999;
const MAX_DIGITS = 12;
const THIN = ' ';
const NBSP = ' ';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'back';

export function formatAmount(n: number): string {
  const value = Math.round(Number(n) || 0);
  const digits = String(Math.abs(value));
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += THIN;
    out += digits[i];
  }
  return value < 0 ? `-${out}` : out;
}

export function formatMoney(n: number): string {
  return `${formatAmount(n)}${NBSP}FCFA`;
}

// Short form for chart axes: 950, 450 k, 1,3 M.
export function compactAmount(n: number): string {
  const v = Math.round(Number(n) || 0);
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(1).replace('.', ',').replace(/,0$/, '')}${NBSP}M`;
  if (a >= 1000) return `${sign}${Math.round(a / 1000)}${NBSP}k`;
  return `${sign}${a}`;
}

export function parseAmount(s: string | null | undefined): number | null {
  const compact = String(s ?? '').replace(/[   ]/g, '');
  if (!/^\d+$/.test(compact)) return null;
  return Number(compact);
}

export function keypadPress(current: string, key: string): string {
  const value = current || '';
  if (key === 'back') return value.slice(0, -1);
  if (!/^\d+$/.test(key)) return value;
  const next = (value + key).replace(/^0+/, '');
  return next.length > MAX_DIGITS ? value : next;
}
