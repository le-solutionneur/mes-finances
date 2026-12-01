import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { ReminderGuide } from '@/modules/settings/components/ReminderGuide';

export const Route = createFileRoute('/plus/rappel')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Rappel quotidien" back="/plus" />
      <ReminderGuide />
    </Page>
  );
}
