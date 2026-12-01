import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { StatsPanels } from '@/modules/stats/components/StatsPanels';

export const Route = createFileRoute('/stats')({ component: Stats });

function Stats() {
  return (
    <Page>
      <PageHeader title="Statistiques" />
      <StatsPanels />
    </Page>
  );
}
