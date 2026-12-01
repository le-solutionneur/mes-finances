import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { RecurringList } from '@/modules/recurring/components/RecurringList';

export const Route = createFileRoute('/plus/recurrentes')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Récurrentes" back="/plus" />
      <RecurringList />
    </Page>
  );
}
