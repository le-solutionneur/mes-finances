// « Masquer les montants »: a per-device display preference (not part of the data or the backups).
const KEY = 'mf.hideAmounts';
const listeners = new Set<() => void>();

function read(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

let hidden = read();

export const privacy = {
  get: () => hidden,
  set(value: boolean) {
    hidden = value;
    try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* private mode: the choice lasts for the session */ }
    listeners.forEach((l) => l());
  },
  toggle() { privacy.set(!hidden); },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

export const MASK = '•••';
export const maskMoney = () => `${MASK} FCFA`;
