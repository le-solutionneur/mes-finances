import { Link } from '@tanstack/react-router';
import { useBackupStatus } from '../hooks/useBackup';

export function BackupReminder() {
  const s = useBackupStatus();
  if (!s.hasData || !s.stale) return null;
  return (
    <div className="mb-3.5 flex items-center gap-3 rounded-[20px] bg-primary-soft py-2.5 pr-2.5 pl-4 text-sm font-semibold">
      <span aria-hidden="true">💾</span>
      <span className="flex-1">{s.last ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Pense à sauvegarder tes données.'}</span>
      <Link to="/plus/sauvegarde" className="press bg-cta inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-bold">Sauvegarder</Link>
    </div>
  );
}
