import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { AdviceList, BeforeInvesting } from '@/modules/advice/components/AdvicePage';

export const Route = createFileRoute('/plus/conseils')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Conseils" back="/plus" />
      <AdviceList />
      <BeforeInvesting />
    </Page>
  );
}
