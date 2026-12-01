import { useState } from 'react';
import { Button, Card, Chips, ErrorText, SectionTitle } from '@/shared/components/ui';
import { useOverlay } from '@/shared/components/ui/overlays';
import { daysBetween, formatDateFr, today } from '@/shared/lib/dates';
import { useBackupActions, useBackupStatus, type ExportPeriod } from '../hooks/useBackup';
import { RestoreButton } from './RestoreButton';

export function BackupPanel() {
  const status = useBackupStatus();
  const actions = useBackupActions();
  const { toast } = useOverlay();
  const [period, setPeriod] = useState<ExportPeriod>('month');
  const lastText = status.last
    ? `Dernière sauvegarde : ${formatDateFr(status.last)}${daysBetween(status.last, today()) > 7 ? ' (il y a plus de 7 jours)' : ''}.`
    : 'Aucune sauvegarde pour le moment.';
  return (
    <>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Sauvegarder</SectionTitle>
        <p>{lastText}</p>
        <p className="text-sm text-muted">Tes données ne sont que sur cet appareil. Sauvegarde régulièrement : sur iPhone, choisis « Enregistrer dans Fichiers » (iCloud Drive) dans le menu de partage.</p>
        <ErrorText message={actions.error} />
        <Button block onClick={async () => { if (await actions.backupNow()) toast('Sauvegarde créée.'); }}>💾 Sauvegarder maintenant</Button>
      </Card>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Restaurer</SectionTitle>
        <p className="text-sm text-muted">Pour passer du téléphone au PC (ou l'inverse) : sauvegarde sur l'un, restaure sur l'autre. Le téléphone reste la référence.</p>
        <RestoreButton />
      </Card>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Exporter vers Excel</SectionTitle>
        <Chips options={[{ value: 'month', label: 'Ce mois-ci' }, { value: 'year', label: 'Cette année' }, { value: 'all', label: 'Tout' }]} value={period} onChange={(v) => setPeriod(v as ExportPeriod)} />
        <p className="text-sm text-muted">Feuilles : opérations de la période, comptes, budgets du mois, objectifs, prêts et emprunts.</p>
        <Button variant="secondary" block onClick={async () => { if (await actions.exportExcel(period)) toast('Export Excel créé.'); }}>📊 Exporter (.xlsx)</Button>
      </Card>
    </>
  );
}
