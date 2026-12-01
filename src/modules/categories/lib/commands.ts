import { ValidationError, type Category } from '@/shared/lib/finance';
import { find, newChange, reorderChange, stamp, type Command } from '@/shared/lib/change';
import { DEFAULT_CATEGORIES } from './defaults';

export const ensureDefaults: Command<void> = (data, env) => {
  const change = newChange();
  if (data.categories.length) return change;
  const order = { expense: 0, income: 0 };
  for (const c of DEFAULT_CATEGORIES) change.puts.push({ store: 'categories', rec: stamp(env, { ...c, order: order[c.kind]++, archived: false }) });
  return change;
};

export interface CategoryInput { id?: string; name: string; kind?: Category['kind']; emoji?: string; color?: string }

export const saveCategory: Command<CategoryInput, Category> = (data, env, input) => {
  const name = String(input.name || '').trim();
  if (!name) throw new ValidationError('Donne un nom à la catégorie.');
  const existing = input.id ? find(data.categories, input.id) : undefined;
  const kind = existing ? existing.kind : input.kind === 'income' ? 'income' : 'expense';
  const orders = data.categories.filter((c) => c.kind === kind).map((c) => c.order ?? 0);
  const rec = stamp(env, {
    ...(existing || { archived: false, order: orders.length ? Math.max(...orders) + 1 : 0 }),
    name, kind, emoji: String(input.emoji || '').trim() || '🏷️', color: input.color || existing?.color || '#757575',
  } as Category, existing);
  return { puts: [{ store: 'categories', rec }], deletes: [], result: rec };
};

export const archiveCategory: Command<{ id: string }> = (data, env, { id }) => {
  const category = find(data.categories, id);
  if (category.system === 'fees') throw new ValidationError('La catégorie Frais ne peut pas être archivée.');
  return { puts: [{ store: 'categories', rec: stamp(env, { ...category, archived: true }, category) }], deletes: [] };
};

export const unarchiveCategory: Command<{ id: string }> = (data, env, { id }) => {
  const category = find(data.categories, id);
  return { puts: [{ store: 'categories', rec: stamp(env, { ...category, archived: false }, category) }], deletes: [] };
};

export const reorderCategory: Command<{ id: string; delta: number }> = (data, env, { id, delta }) => reorderChange(data.categories, 'categories', id, delta, env);
