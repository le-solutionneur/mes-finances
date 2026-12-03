import { createFileRoute, Link } from '@tanstack/react-router';
import {
  BellRing, DatabaseBackup, HandCoins, Lightbulb, PiggyBank, Repeat2, Settings2, Tags, Target, WalletMinimal,
} from 'lucide-react';
import { Card } from '@/shared/components/ui';
import { Page, PageHeader } from '@/shared/components/layout';
import { IconChevron } from '@/shared/components/ui/icons';

export const Route = createFileRoute('/plus/')({ component: More });

// Each entry: a thin line icon (Lucide) on a softly tinted tile of its own hue.
const ENTRIES = [
  { to: '/plus/conseils', Icon: Lightbulb, hue: '#e89a06', title: 'Conseils', sub: 'Repères sur ton budget, ton épargne, tes dettes' },
  { to: '/plus/budgets', Icon: Target, hue: '#2a78d6', title: 'Budgets', sub: 'Plafonds mensuels par catégorie' },
  { to: '/plus/objectifs', Icon: PiggyBank, hue: '#e0508a', title: "Objectifs d'épargne", sub: 'Mettre de côté pour un projet' },
  { to: '/plus/prets', Icon: HandCoins, hue: '#0e9f9a', title: 'Prêts & emprunts', sub: 'Argent prêté ou emprunté' },
  { to: '/plus/recurrentes', Icon: Repeat2, hue: '#7c5cf0', title: 'Opérations récurrentes', sub: 'Loyer, salaire, abonnements…' },
  { to: '/plus/comptes', Icon: WalletMinimal, hue: '#14a06a', title: 'Comptes', sub: 'Espèces, Mobile Money, banque, corrections' },
  { to: '/plus/categories', Icon: Tags, hue: '#eb6834', title: 'Catégories', sub: 'Dépenses et entrées' },
  { to: '/plus/sauvegarde', Icon: DatabaseBackup, hue: '#2f96d8', title: 'Sauvegarde & export', sub: 'Sauvegarder, restaurer, exporter vers Excel' },
  { to: '/plus/rappel', Icon: BellRing, hue: '#e2445c', title: 'Rappel quotidien', sub: 'Ne plus oublier de noter' },
  { to: '/plus/reglages', Icon: Settings2, hue: '#6b7385', title: 'Réglages', sub: 'Thème, version, effacement' },
] as const;

function More() {
  return (
    <Page>
      <PageHeader title="Plus" />
      <Card tight>
        {ENTRIES.map(({ to, Icon, hue, title, sub }) => (
          <Link key={to} to={to} className="press flex min-h-[64px] items-center gap-3.5 border-b border-line px-4 py-2.5 last:border-b-0">
            <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px]"
              style={{ background: `color-mix(in srgb, ${hue} 15%, var(--surface))`, color: `color-mix(in srgb, ${hue} 82%, var(--text))` }}>
              <Icon size={21} strokeWidth={1.75} absoluteStrokeWidth />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold tracking-tight">{title}</span>
              <span className="block truncate text-[13px] text-muted">{sub}</span>
            </span>
            <IconChevron size={18} className="text-muted" />
          </Link>
        ))}
      </Card>
    </Page>
  );
}
