import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { DebtList } from '@/modules/debts/components/DebtList';

export const Route = createFileRoute('/plus/prets')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Prêts & emprunts" back="/plus" />
      <DebtList />
    </Page>
  );
}
