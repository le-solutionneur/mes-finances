import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { AccountList } from '@/modules/accounts/components/AccountList';

export const Route = createFileRoute('/plus/comptes')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Comptes" back="/plus" />
      <AccountList />
    </Page>
  );
}
