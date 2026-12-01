import { Link } from '@tanstack/react-router';
import { useBackupStatus } from '../hooks/useBackup';

export function BackupReminder() {
  const s = useBackupStatus();
  if (!s.hasData || !s.stale) return null;
  return (
    <div className="mb-3.5 flex items-center gap-2.5 rounded-2xl bg-primary-soft px-3.5 py-3 text-sm">
      <span aria-hidden="true">💾</span>
      <span className="flex-1">{s.last ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Pense à sauvegarder tes données.'}</span>
      <Link to="/plus/sauvegarde" className="inline-flex min-h-10 items-center rounded-xl bg-primary px-3 font-semibold text-on-primary">Sauvegarder</Link>
    </div>
  );
}
