import { createFileRoute } from '@tanstack/react-router';
import { Page } from '@/shared/components/layout';
import { AccountStrip, BalanceHero } from '@/modules/accounts/components/BalanceHero';
import { MonthSummary } from '@/modules/transactions/components/MonthSummary';
import { LastEntry } from '@/modules/transactions/components/LastEntry';
import { PendingRecurring } from '@/modules/recurring/components/PendingRecurring';
import { AdviceCard, HomeAlerts } from '@/modules/advice/components/AdviceCard';
import { BackupReminder } from '@/modules/backup/components/BackupReminder';

export const Route = createFileRoute('/')({ component: Home });

// Home: composition only (spec §5.5 order + advisor card).
function Home() {
  return (
    <Page>
      <BalanceHero />
      <AccountStrip />
      <MonthSummary />
      <AdviceCard />
      <PendingRecurring />
      <HomeAlerts />
      <BackupReminder />
      <LastEntry />
    </Page>
  );
}
