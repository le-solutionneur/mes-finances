import { Card, EmptyState, Money, SectionTitle } from '@/shared/components/ui';
import { useAdvice, useBeforeInvesting } from '../hooks/useAdvice';
import { AdviceItem } from './AdviceCard';

const PRINCIPLES = [
  "Ne place que de l'argent dont tu n'auras pas besoin avant longtemps.",
  'Plus un rendement promis est élevé, plus le risque l’est aussi.',
  'Méfie-toi de tout rendement « garanti » élevé et des intermédiaires non agréés.',
  'Compare les frais : ils réduisent ce que tu gagnes, chaque année.',
  'Ne mets pas tout au même endroit.',
];

export function AdviceList() {
  const list = useAdvice();
  return (
    <Card>
      <SectionTitle>Tes repères du moment</SectionTitle>
      {list.length
        ? <div className="flex flex-col gap-2">{list.map((a) => <AdviceItem key={a.id} a={a} />)}</div>
        : <EmptyState emoji="🌱">Rien à signaler pour l'instant. Les conseils apparaissent au fil de tes saisies, dès que l'historique est suffisant.</EmptyState>}
    </Card>
  );
}

// General markers only: never a product, an allocation or an amount to invest.
export function BeforeInvesting() {
  const b = useBeforeInvesting();
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>Avant de placer</SectionTitle>
      {b.surplus === null ? (
        <p className="text-muted">Pas encore assez d'historique : il faut au moins un mois complet de dépenses pour calculer ton matelas de sécurité.</p>
      ) : b.surplus > 0 ? (
        <p>Au-delà d'un matelas de 3 mois de dépenses (<Money value={(b.monthlyExpense || 0) * 3} />), <strong><Money value={b.surplus} /></strong> de ton disponible ne sont réservés à rien.</p>
      ) : (
        <p>Commence par constituer un matelas de sécurité de 3 mois de dépenses (<Money value={(b.monthlyExpense || 0) * 3} />) : il te manque <Money value={-b.surplus} />.</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {b.checks.map((c) => <li key={c.label} className="flex gap-2"><span aria-hidden="true">{c.ok ? '✅' : '⬜'}</span><span>{c.label}</span></li>)}
      </ul>
      <div>
        <div className="mb-1.5 text-sm font-semibold text-muted">Repères généraux</div>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">{PRINCIPLES.map((p) => <li key={p}>{p}</li>)}</ul>
      </div>
      <p className="rounded-2xl bg-surface-2 p-3.5 text-sm">Avant de choisir un produit, demande l'avis d'un conseiller agréé (banque, société de bourse agréée). Ces repères sont généraux et ne constituent pas un conseil en placement.</p>
    </Card>
  );
}
