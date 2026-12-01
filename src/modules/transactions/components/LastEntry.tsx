import { Card, EmptyState } from '@/shared/components/ui';
import { useLastEntryText } from '../hooks/useSummary';

export function LastEntry() {
  const l = useLastEntryText();
  return (
    <>
      {l.empty && <Card><EmptyState emoji="👇">Appuie sur le bouton + pour noter ta première dépense.</EmptyState></Card>}
      <p className="text-center text-sm text-muted">{l.text}</p>
    </>
  );
}
