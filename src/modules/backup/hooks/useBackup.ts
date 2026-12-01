// Backup, restore and Excel export (spec §5.12).
import { useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import { daysBetween, dateOfIso, monthOf, monthRange, today as todayFn } from '@/shared/lib/dates';
import { nowIso } from '@/shared/lib/ids';
import { restoreBackup, setMeta } from '@/modules/settings/lib/commands';
import { backupFileName, buildBackup, parseBackupText, type ParsedBackup } from '../lib/backup';
import { saveFile, workbookSheets } from '../lib/export';
import { buildXlsx } from '../lib/xlsx';

export type ExportPeriod = 'month' | 'year' | 'all';

export function useBackupStatus() {
  const data = useData();
  const today = todayFn();
  const last = data.meta.lastBackupAt ? dateOfIso(data.meta.lastBackupAt) : null;
  return { last, stale: !last || daysBetween(last, today) > 7, hasData: data.transactions.length > 0 };
}

export function useBackupActions() {
  const data = useData();
  const meta = useAction(setMeta);
  return {
    error: meta.error,
    backupNow: async () => {
      const json = JSON.stringify(buildBackup(data, nowIso()), null, 1);
      const result = await saveFile(new Blob([json], { type: 'application/json' }), backupFileName(todayFn()));
      if (result === 'cancelled') return false;
      return (await meta.run({ lastBackupAt: nowIso() })).ok;
    },
    exportExcel: async (period: ExportPeriod) => {
      const today = todayFn();
      const current = monthOf(today);
      const range = period === 'month' ? monthRange(current) : period === 'year' ? { start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31` } : null;
      const bytes = buildXlsx(workbookSheets(data, range && { from: range.start, to: range.end }, { budgetMonth: current, today }));
      const blob = new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      return (await saveFile(blob, `mes-finances-${today}.xlsx`)) !== 'cancelled';
    },
  };
}

export function useRestore() {
  const [parsed, setParsed] = useState<Extract<ParsedBackup, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const restore = useAction(restoreBackup);
  return {
    parsed, error: error || restore.error,
    readFile: async (file: File) => {
      const result = parseBackupText(await file.text());
      if (!result.ok) { setError(result.error); setParsed(null); return; }
      setError(null);
      setParsed(result);
    },
    cancel: () => setParsed(null),
    confirm: async () => {
      if (!parsed) return false;
      const ok = (await restore.run({ data: parsed.data })).ok;
      if (ok) setParsed(null);
      return ok;
    },
  };
}
