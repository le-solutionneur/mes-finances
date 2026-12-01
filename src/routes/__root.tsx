import { createRootRoute, Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';
import { OverlayProvider } from '@/shared/components/ui/overlays';
import { Button } from '@/shared/components/ui';
import { TabBar } from '@/shared/components/layout';
import { useFinanceData } from '@/shared/hooks/useFinance';
import { useBootstrap } from '@/modules/onboarding/hooks/useBootstrap';
import { useApplyTheme } from '@/modules/settings/hooks/useTheme';
import { EntrySheetProvider } from '@/modules/transactions/components/EntrySheetProvider';
import { useEntrySheet } from '@/modules/transactions/hooks/useEntrySheet';
import { Onboarding } from '@/modules/onboarding/components/Onboarding';
import { UpdatePrompt } from '@/modules/settings/components/UpdatePrompt';

export const Route = createRootRoute({ component: RootLayout });

function StorageError() {
  return (
    <main className="flex min-h-[80vh] flex-col justify-center gap-3 p-6 text-center">
      <div aria-hidden="true" className="text-5xl">🔒</div>
      <h1 className="text-2xl font-bold">Stockage indisponible</h1>
      <p>Mes Finances n'arrive pas à accéder au stockage de l'appareil, où tes données sont gardées.</p>
      <p className="text-muted">Vérifie que tu n'es pas en navigation privée et que le stockage des sites n'est pas bloqué dans les réglages du navigateur, puis rouvre l'application.</p>
      <Button onClick={() => location.reload()}>Réessayer</Button>
    </main>
  );
}

function Shell() {
  const open = useEntrySheet();
  // ?saisie opens the entry sheet right away (shortcut, reminder link).
  useEffect(() => {
    if (new URLSearchParams(location.search).has('saisie')) {
      history.replaceState(null, '', location.pathname + location.hash);
      open();
    }
  }, [open]);
  return (
    <>
      <Outlet />
      <TabBar onAdd={() => open()} />
    </>
  );
}

function RootLayout() {
  const { data, error, isPending } = useFinanceData();
  useApplyTheme(data);
  const ready = useBootstrap(data);
  if (error) return <StorageError />;
  if (isPending || !data || !ready) return null;
  return (
    <OverlayProvider>
      <EntrySheetProvider>
        {data.meta.onboardingDone ? <Shell /> : <Onboarding />}
      </EntrySheetProvider>
      <UpdatePrompt />
    </OverlayProvider>
  );
}
