import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { CategoryList } from '@/modules/categories/components/CategoryList';

export const Route = createFileRoute('/plus/categories')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Catégories" back="/plus" />
      <CategoryList />
    </Page>
  );
}
