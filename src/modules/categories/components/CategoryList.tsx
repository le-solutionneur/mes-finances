import { useState } from 'react';
import { Button, Card, ErrorText, ListRow, Segmented } from '@/shared/components/ui';
import { Sheet, useOverlay } from '@/shared/components/ui/overlays';
import { ColorPicker, Field, TextInput } from '@/shared/components/form';
import type { Category } from '@/shared/lib/finance';
import { CATEGORY_COLORS } from '../lib/defaults';
import { useCategories, useCategoryForm } from '../hooks/useCategories';

function CategorySheet({ category, kind, onClose }: { category: Category | null; kind: Category['kind']; onClose: () => void }) {
  const f = useCategoryForm(category, kind);
  const { toast } = useOverlay();
  return (
    <Sheet title={category ? category.name : 'Nouvelle catégorie'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <ErrorText message={f.error} />
        <div className="flex items-end gap-2.5">
          <div className="w-20"><Field label="Emoji"><TextInput className="text-center text-[22px]" maxLength={8} placeholder="🏷️" value={f.form.emoji} onChange={(v) => f.set({ emoji: v })} /></Field></div>
          <div className="flex-1"><Field label="Nom"><TextInput maxLength={40} value={f.form.name} onChange={(v) => f.set({ name: v })} /></Field></div>
        </div>
        <Field label="Couleur"><ColorPicker colors={CATEGORY_COLORS} value={f.form.color} onChange={(c) => f.set({ color: c })} /></Field>
        <Button block onClick={async () => { if (await f.save()) { onClose(); toast(category ? 'Catégorie modifiée.' : 'Catégorie créée.'); } }}>{category ? 'Enregistrer' : 'Créer la catégorie'}</Button>
        {category && (
          <>
            <div className="flex gap-2.5">
              <Button variant="secondary" className="flex-1" onClick={() => f.move(-1)}>↑ Monter</Button>
              <Button variant="secondary" className="flex-1" onClick={() => f.move(1)}>↓ Descendre</Button>
            </div>
            {category.system
              ? <p className="text-sm text-muted">Catégorie utilisée pour les frais de transfert : elle ne peut pas être archivée.</p>
              : <Button variant="ghost" block onClick={async () => { if (await f.archive()) { onClose(); toast('Catégorie archivée. Ses opérations sont conservées.'); } }}>Archiver la catégorie</Button>}
          </>
        )}
      </div>
    </Sheet>
  );
}

export function CategoryList() {
  const c = useCategories();
  const [edit, setEdit] = useState<Category | null | undefined>(undefined);
  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setEdit(null)}>+ Catégorie</Button></div>
      <div className="mb-3.5"><Segmented options={[{ value: 'expense', label: 'Dépenses' }, { value: 'income', label: 'Entrées' }]} value={c.kind} onChange={c.setKind} /></div>
      <Card tight>{c.active.map((cat) => <ListRow key={cat.id} emoji={cat.emoji} accent={cat.color} title={cat.name} onClick={() => setEdit(cat)} end={<span className="text-muted">›</span>} />)}</Card>
      {c.archived.length > 0 && (
        <details className="my-2">
          <summary className="min-h-11 cursor-pointer px-1 py-2.5 font-semibold text-muted">Catégories archivées ({c.archived.length})</summary>
          <Card tight>{c.archived.map((cat) => <ListRow key={cat.id} emoji={cat.emoji} title={cat.name} end={<Button variant="secondary" onClick={() => c.unarchive(cat.id)}>Réactiver</Button>} />)}</Card>
        </details>
      )}
      {edit !== undefined && <CategorySheet category={edit} kind={c.kind} onClose={() => setEdit(undefined)} />}
    </>
  );
}
