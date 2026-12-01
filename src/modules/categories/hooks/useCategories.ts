import { useMemo, useState } from 'react';
import { useData } from '@/shared/hooks/useFinance';
import { useAction } from '@/shared/hooks/useAction';
import type { Category } from '@/shared/lib/finance';
import { archiveCategory, reorderCategory, saveCategory, unarchiveCategory } from '../lib/commands';
import { CATEGORY_COLORS } from '../lib/defaults';
import { activeCategories } from '../lib/selectors';

export function useCategories() {
  const data = useData();
  const [kind, setKind] = useState<Category['kind']>('expense');
  const unarchive = useAction(unarchiveCategory);
  const lists = useMemo(() => ({
    active: activeCategories(data, kind),
    archived: data.categories.filter((c) => c.archived && c.kind === kind),
  }), [data, kind]);
  return { kind, setKind, ...lists, unarchive: (id: string) => unarchive.run({ id }) };
}

export function useCategoryForm(category: Category | null, kind: Category['kind']) {
  const [form, setForm] = useState({ name: category?.name ?? '', emoji: category?.emoji ?? '', color: category?.color ?? CATEGORY_COLORS[0] });
  const save = useAction(saveCategory);
  const archive = useAction(archiveCategory);
  const reorder = useAction(reorderCategory);
  return {
    form, error: save.error || archive.error,
    set: (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch })),
    save: async () => (await save.run({ id: category?.id, kind, ...form })).ok,
    archive: async () => (category ? (await archive.run({ id: category.id })).ok : false),
    move: (delta: number) => category && reorder.run({ id: category.id, delta }),
  };
}
