import { SCHEMA_VERSION, STORES, type FinanceData, type Settings } from '@/shared/lib/finance';
import { MAX_AMOUNT } from '@/shared/lib/money';

const APP_TAG = 'mes-finances';

export type BackupData = Omit<FinanceData, 'meta'> & { settings: Settings };
export type ParsedBackup =
  | { ok: true; data: BackupData; summary: { exportedAt?: string; accounts: number; transactions: number } }
  | { ok: false; error: string };

export function buildBackup(state: FinanceData, nowIso: string) {
  const data: Record<string, unknown> = Object.fromEntries(STORES.map((s) => [s, state[s] || []]));
  data.settings = (state.meta && state.meta.settings) || {};
  return { app: APP_TAG, schemaVersion: SCHEMA_VERSION, exportedAt: nowIso, data };
}

const fail = (error: string): ParsedBackup => ({ ok: false, error });
const isAmount = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MAX_AMOUNT;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function validateBackup(obj: any): ParsedBackup {
  if (!obj || typeof obj !== 'object' || obj.app !== APP_TAG || !obj.data || typeof obj.data !== 'object') {
    return fail("Ce fichier n'est pas une sauvegarde de Mes Finances.");
  }
  if (!Number.isInteger(obj.schemaVersion) || obj.schemaVersion < 1) return fail("Ce fichier n'est pas une sauvegarde de Mes Finances.");
  if (obj.schemaVersion > SCHEMA_VERSION) {
    return fail("Cette sauvegarde vient d'une version plus récente de l'application. Mets l'application à jour puis réessaie.");
  }
  const { data } = obj;
  for (const s of STORES) {
    if (!Array.isArray(data[s])) return fail(`Sauvegarde endommagée : données manquantes (${s}).`);
    for (const rec of data[s]) if (!rec || typeof rec.id !== 'string' || !rec.id) return fail('Sauvegarde endommagée : élément sans identifiant.');
  }
  const accountIds = new Set(data.accounts.map((a: { id: string }) => a.id));
  for (const t of data.transactions) {
    if (!isAmount(t.amount) || t.amount === 0) return fail('Sauvegarde endommagée : montant invalide.');
    const refs = t.type === 'transfer' ? [t.accountId, t.toAccountId] : [t.accountId];
    if (refs.some((id: string) => !accountIds.has(id))) return fail('Sauvegarde endommagée : une opération fait référence à un compte inconnu.');
  }
  for (const s of ['budgets', 'goalMoves', 'debts', 'recurring', 'goals', 'accounts']) {
    for (const rec of data[s]) {
      const value = s === 'goals' ? rec.target : s === 'accounts' ? Math.abs(rec.initialBalance || 0) : rec.amount;
      if (!isAmount(value)) return fail('Sauvegarde endommagée : montant invalide.');
    }
  }
  const out = Object.fromEntries(STORES.map((s) => [s, data[s]])) as BackupData;
  out.settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
  return { ok: true, data: out, summary: { exportedAt: obj.exportedAt, accounts: data.accounts.length, transactions: data.transactions.length } };
}

export function parseBackupText(text: string): ParsedBackup {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    return fail("Fichier illisible : ce n'est pas un fichier de sauvegarde valide.");
  }
  return validateBackup(obj);
}

export const backupFileName = (today: string) => `mes-finances-sauvegarde-${today}.json`;
