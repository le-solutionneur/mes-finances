import { STORES, type FinanceData, type Meta } from '@/shared/lib/finance';
import type { Command } from '@/shared/lib/change';
import type { BackupData } from '@/modules/backup/lib/backup';

export const setMeta: Command<Partial<Meta>> = (_data, _env, meta) => ({ puts: [], deletes: [], meta });

// Replaces everything with a validated backup; keeps the app out of onboarding and the last backup date.
export const restoreBackup: Command<{ data: BackupData }> = (data, _env, { data: backup }) => {
  const stores = Object.fromEntries(STORES.map((s) => [s, backup[s] || []])) as Omit<FinanceData, 'meta'>;
  const meta: Meta = { onboardingDone: true };
  if (backup.settings) meta.settings = backup.settings;
  if (data.meta.lastBackupAt) meta.lastBackupAt = data.meta.lastBackupAt;
  return { puts: [], deletes: [], replace: { data: stores, meta } };
};

export const wipe: Command<void> = () => ({ puts: [], deletes: [], wipe: true });
