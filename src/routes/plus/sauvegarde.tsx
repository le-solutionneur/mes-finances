import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { BackupPanel } from '@/modules/backup/components/BackupPanel';

export const Route = createFileRoute('/plus/sauvegarde')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Sauvegarde & export" back="/plus" />
      <BackupPanel />
    </Page>
  );
}
