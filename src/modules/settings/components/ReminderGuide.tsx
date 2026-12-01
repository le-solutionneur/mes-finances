// On iPhone a home-screen web app keeps its storage apart from Safari: a Shortcuts « Open URL » would
// open an empty Safari copy. A daily reminder in the Reminders app is the reliable way.
import { Button, Card, SectionTitle } from '@/shared/components/ui';
import { useOverlay } from '@/shared/components/ui/overlays';

const STEPS = [
  "Ouvre l'app Rappels et crée un rappel « Noter mes dépenses ».",
  'Touche ⓘ, active « Date » et « Heure », choisis 20:00.',
  'Dans « Répéter », choisis « Tous les jours ».',
  "Le soir, touche la notification puis l'icône Mes Finances : la saisie est à un geste (bouton +).",
];

export function ReminderGuide() {
  const { toast } = useOverlay();
  const url = `${location.origin}${location.pathname}?saisie`;
  return (
    <>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Sur iPhone</SectionTitle>
        <p>Le plus fiable est un rappel répété chaque soir dans l'app Rappels :</p>
        <ol className="flex flex-col gap-2">{STEPS.map((s, i) => <li key={s}><strong>{i + 1}. </strong>{s}</li>)}</ol>
        <p className="text-sm text-muted">Un raccourci « Ouvrir l'URL » ouvrirait Safari et non l'application installée, qui garde ses données à part : utilise plutôt l'icône de l'écran d'accueil.</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <SectionTitle>Sur Android ou ordinateur</SectionTitle>
        <p className="text-sm text-muted">Cette adresse ouvre directement la saisie (raccourci, favori, rappel avec lien) :</p>
        <code className="block rounded-xl bg-surface-2 p-2.5 break-all">{url}</code>
        <Button variant="secondary" block onClick={async () => {
          try { await navigator.clipboard.writeText(url); toast('Adresse copiée.'); } catch { toast("Copie impossible : sélectionne l'adresse à la main."); }
        }}>Copier l'adresse</Button>
      </Card>
      <p className="text-center text-sm text-muted">L'accueil affiche aussi la date de ta dernière saisie.</p>
    </>
  );
}
