import { useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Banner, Button, ErrorText } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { dateOfIso, formatDateFr } from '@/shared/lib/dates';
import { useRestore } from '../hooks/useBackup';

export function RestoreButton({ label = 'Choisir un fichier de sauvegarde' }: { label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const r = useRestore();
  const { toast } = useOverlay();
  const navigate = useNavigate();
  const s = r.parsed?.summary;
  return (
    <>
      <input ref={input} type="file" accept=".json,application/json" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) r.readFile(f); }} />
      <ErrorText message={r.error} />
      <Button variant="secondary" block onClick={() => input.current?.click()}>{label}</Button>
      {s && (
        <Sheet title="Restaurer cette sauvegarde ?" onClose={r.cancel}>
          <div className="flex flex-col gap-3">
            <p>Sauvegarde du {s.exportedAt ? formatDateFr(dateOfIso(s.exportedAt)) : 'date inconnue'} — {s.accounts} compte{s.accounts > 1 ? 's' : ''}, {s.transactions} opération{s.transactions > 1 ? 's' : ''}.</p>
            <Banner tone="warn" icon="⚠️">Toutes tes données actuelles seront remplacées.</Banner>
            <div className="flex gap-2.5">
              <Button variant="secondary" className="flex-1" onClick={r.cancel}>Annuler</Button>
              <Button variant="danger" className="flex-1" onClick={async () => { if (await r.confirm()) { toast('Données restaurées.'); navigate({ to: '/' }); } }}>Restaurer</Button>
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}
