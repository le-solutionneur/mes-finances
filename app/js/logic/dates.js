// Local calendar dates as 'YYYY-MM-DD', months as 'YYYY-MM'. Week starts on Monday (1) and ends on Sunday (7).
const pad = (n) => String(n).padStart(2, '0');

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre',
  'octobre', 'novembre', 'décembre'];
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export const MONTH_NAMES = MONTHS;
export const DAY_NAMES = DAYS;

export function toISODate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today() {
  return toISODate(new Date());
}

export function parseISODate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISODate(parseISODate(s)) === s;
}

export function addDays(s, n) {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

// Calendar days from a to b, immune to daylight-saving shifts.
export function daysBetween(a, b) {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function monthOf(s) {
  return s.slice(0, 7);
}

export function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

export function monthDiff(a, b) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function monthRange(ym) {
  return { start: `${ym}-01`, end: `${ym}-${pad(daysInMonth(ym))}` };
}

export function weekdayOf(s) {
  const js = parseISODate(s).getDay(); // 0 = Sunday
  return js === 0 ? 7 : js;
}

export function formatDateFr(s) {
  const d = parseISODate(s);
  return `${DAYS[weekdayOf(s) - 1]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(s) {
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}

export function formatMonthFr(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function dateOfIso(isoTimestamp) {
  return toISODate(new Date(isoTimestamp));
}
