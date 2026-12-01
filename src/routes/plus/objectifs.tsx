import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/shared/components/layout';
import { GoalList } from '@/modules/goals/components/GoalList';

export const Route = createFileRoute('/plus/objectifs')({ component: Screen });

function Screen() {
  return (
    <Page>
      <PageHeader title="Objectifs" back="/plus" />
      <GoalList />
    </Page>
  );
}
