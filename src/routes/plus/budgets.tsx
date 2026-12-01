import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { BudgetList } from '@/modules/budgets/components/BudgetList';

export const Route = createFileRoute('/plus/budgets')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Budgets" back="/plus" />
      <BudgetList />
    </Page>
  );
}
