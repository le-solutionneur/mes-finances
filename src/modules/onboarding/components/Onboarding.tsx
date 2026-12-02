import { Button, Card, Chips, ErrorText } from '@/shared/components/ui';
import { AmountInput, DateInput, Field, SelectInput, TextInput } from '@/shared/components/form';
import { Page } from '@/shared/components/layout';
import { useData } from '@/shared/hooks/useFinance';
import { ACCOUNT_TYPES } from '@/modules/accounts/lib/defaults';
import { activeCategories } from '@/modules/categories/lib/selectors';
import { RestoreButton } from '@/modules/backup/components/RestoreButton';
import { useOnboarding } from '../hooks/useOnboarding';

export function Onboarding() {
  const data = useData();
  const o = useOnboarding();

  if (o.step === 0) {
    return (
      <Page>
        <div className="flex flex-col gap-3 pt-[6vh]">
          <div aria-hidden="true" className="hero-card mx-auto mb-3 grid h-24 w-24 place-items-center rounded-[30px] text-5xl">💰</div>
          <h1 className="text-center font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Bienvenue dans<br />Mes Finances</h1>
          <p className="mb-3 text-center text-[16px] leading-relaxed text-muted">Note tes dépenses et tes entrées en quelques secondes, et sache toujours où tu en es. Tes données restent sur cet appareil.</p>
          <Button block onClick={() => o.goTo(1)}>Commencer</Button>
          <RestoreButton label="J'ai une sauvegarde à restaurer" />
          <Button variant="ghost" block onClick={o.skip}>Passer</Button>
          <ErrorText message={o.error} />
        </div>
      </Page>
    );
  }

  if (o.step === 1) {
    return (
      <Page>
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-[30px] font-bold tracking-[-0.02em]">Tes comptes</h1>
          <p className="text-muted">Espèces, Mobile Money, banque… Indique ce que tu as sur chacun aujourd'hui. Les opérations plus anciennes ne sont pas à saisir : elles sont déjà comprises dans ce solde.</p>
          <ErrorText message={o.error} />
          {o.rows.map((r, i) => (
            <Card key={i} className="flex flex-col gap-3">
              <Field label="Nom du compte"><TextInput value={r.name} maxLength={40} placeholder="Ex. Orange Money" onChange={(v) => o.updateRow(i, { name: v })} /></Field>
              <Field label="Type"><SelectInput value={r.type} options={ACCOUNT_TYPES.map((t) => ({ value: t.value, label: `${t.emoji} ${t.label}` }))} onChange={(v) => o.updateRow(i, { type: v as typeof r.type })} /></Field>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Solde actuel (FCFA)"><AmountInput value={r.balance} onChange={(v) => o.updateRow(i, { balance: v })} /></Field>
                <Field label="À la date du"><DateInput value={r.startDate} max={o.today} onChange={(v) => o.updateRow(i, { startDate: v })} /></Field>
              </div>
              {o.rows.length > 1 && <button type="button" className="min-h-11 text-left font-bold text-danger" onClick={() => o.removeRow(i)}>Retirer ce compte</button>}
            </Card>
          ))}
          <Button variant="ghost" block onClick={o.addRow}>+ Ajouter un compte</Button>
          <Button block onClick={o.next}>Continuer</Button>
        </div>
      </Page>
    );
  }

  const list = (kind: 'expense' | 'income') => (
    <Chips options={activeCategories(data, kind).map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` }))} onChange={() => {}} />
  );
  return (
    <Page>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-[30px] font-bold tracking-[-0.02em]">Tes catégories</h1>
        <p className="text-muted">Voici les catégories proposées. Tu pourras les modifier à tout moment dans Plus → Catégories.</p>
        <h3 className="text-sm font-semibold uppercase text-muted">Dépenses</h3>{list('expense')}
        <h3 className="text-sm font-semibold uppercase text-muted">Entrées</h3>{list('income')}
        <ErrorText message={o.error} />
        <Button block onClick={o.finish}>Garder ces catégories et commencer</Button>
        <Button variant="ghost" block onClick={() => o.goTo(1)}>Retour</Button>
      </div>
    </Page>
  );
}
