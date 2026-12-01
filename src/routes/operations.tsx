import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { OperationsList } from '@/modules/transactions/components/OperationsList';

export const Route = createFileRoute('/operations')({ component: Operations });

function Operations() {
  return (
    <Page>
      <PageHeader title="Opérations" />
      <OperationsList />
    </Page>
  );
}
