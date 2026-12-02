import { createFileRoute, Link } from '@tanstack/react-router';
import { Card } from '@/shared/components/ui';
import { Page, PageHeader } from '@/shared/components/layout';
import { IconChevron } from '@/shared/components/ui/icons';

export const Route = createFileRoute('/plus/')({ component: More });

const ENTRIES = [
  { to: '/plus/conseils', emoji: '💡', title: 'Conseils', sub: 'Repères sur ton budget, ton épargne, tes dettes' },
  { to: '/plus/budgets', emoji: '🎯', title: 'Budgets', sub: 'Plafonds mensuels par catégorie' },
  { to: '/plus/objectifs', emoji: '🐷', title: "Objectifs d'épargne", sub: 'Mettre de côté pour un projet' },
  { to: '/plus/prets', emoji: '🤝', title: 'Prêts & emprunts', sub: 'Argent prêté ou emprunté' },
  { to: '/plus/recurrentes', emoji: '🔁', title: 'Opérations récurrentes', sub: 'Loyer, salaire, abonnements…' },
  { to: '/plus/comptes', emoji: '👛', title: 'Comptes', sub: 'Espèces, Mobile Money, banque, corrections' },
  { to: '/plus/categories', emoji: '🏷️', title: 'Catégories', sub: 'Dépenses et entrées' },
  { to: '/plus/sauvegarde', emoji: '💾', title: 'Sauvegarde & export', sub: 'Sauvegarder, restaurer, exporter vers Excel' },
  { to: '/plus/rappel', emoji: '⏰', title: 'Rappel quotidien', sub: 'Ne plus oublier de noter' },
  { to: '/plus/reglages', emoji: '⚙️', title: 'Réglages', sub: 'Thème, version, effacement' },
] as const;

function More() {
  return (
    <Page>
      <PageHeader title="Plus" />
      <Card tight>
        {ENTRIES.map((e) => (
          <Link key={e.to} to={e.to} className="flex min-h-[64px] items-center gap-3.5 border-b border-line px-4 py-2.5 last:border-b-0">
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-[15px] bg-surface-2 text-xl">{e.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold tracking-tight">{e.title}</span>
              <span className="block truncate text-[13px] text-muted">{e.sub}</span>
            </span>
            <IconChevron size={18} className="text-muted" />
          </Link>
        ))}
      </Card>
    </Page>
  );
}
