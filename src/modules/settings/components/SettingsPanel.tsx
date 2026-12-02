import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button, Card, ErrorText, Segmented, SectionTitle } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { TextInput } from '@/shared/components/form';
import { useSettings } from '../hooks/useSettings';

const VERSION = '2.0.0';

function WipeSheet({ onClose, wipe }: { onClose: () => void; wipe: (typed: string) => Promise<string | null> }) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { toast } = useOverlay();
  return (
    <Sheet title="Dernière confirmation" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p>Tape EFFACER pour supprimer définitivement toutes les données de cet appareil.</p>
        <ErrorText message={error} />
        <TextInput autoComplete="off" autoCapitalize="characters" value={typed} onChange={setTyped} />
        <Button variant="danger" block onClick={async () => {
          const problem = await wipe(typed);
          if (problem) return setError(problem);
          onClose();
          toast('Toutes les données ont été effacées.');
        }}>Effacer définitivement</Button>
      </div>
    </Sheet>
  );
}

export function SettingsPanel() {
  const s = useSettings();
  const { confirm } = useOverlay();
  const [wipeOpen, setWipeOpen] = useState(false);
  return (
    <>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Apparence</SectionTitle>
        <Segmented options={[{ value: 'auto', label: 'Automatique' }, { value: 'light', label: 'Clair' }, { value: 'dark', label: 'Sombre' }]} value={s.theme} onChange={s.setTheme} />
      </Card>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Données</SectionTitle>
        <p>{s.counts.accounts} compte{s.counts.accounts > 1 ? 's' : ''}, {s.counts.transactions} opération{s.counts.transactions > 1 ? 's' : ''}, stockées uniquement sur cet appareil.</p>
        <p className="text-sm">Stockage : <span className="text-muted">{s.persisted}</span></p>
        <Link to="/plus/sauvegarde" className="press inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-surface-2 font-bold">Sauvegarde & export</Link>
      </Card>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Zone sensible</SectionTitle>
        <ErrorText message={s.error} />
        <Button variant="ghost" block className="border-danger text-danger" onClick={async () => {
          if (await confirm({ title: 'Effacer toutes les données ?', message: 'Comptes, opérations, budgets, objectifs, prêts : tout sera supprimé de cet appareil. Pense à sauvegarder avant.', confirmLabel: 'Continuer', danger: true })) setWipeOpen(true);
        }}>Effacer toutes les données</Button>
      </Card>
      <p className="text-center text-sm text-muted">Mes Finances · version {VERSION}</p>
      {wipeOpen && <WipeSheet onClose={() => setWipeOpen(false)} wipe={s.wipe} />}
    </>
  );
}
