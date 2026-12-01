import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { SettingsPanel } from '@/modules/settings/components/SettingsPanel';

export const Route = createFileRoute('/plus/reglages')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Réglages" back="/plus" />
      <SettingsPanel />
    </Page>
  );
}
