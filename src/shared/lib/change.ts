// Helpers for pure commands: they read a FinanceData snapshot and return a Change (what to write).
import { emptyData, ValidationError, type Change, type Env, type FinanceData, type StoreName } from './finance';

type Rec = { id: string; createdAt?: string; updatedAt?: string };

export type Command<I, R = unknown> = (data: FinanceData, env: Env, input: I) => Change<R>;

export const newChange = <R>(): Change<R> => ({ puts: [], deletes: [] });

// Gives a record its id and timestamps, keeping the creation date of an existing one.
export function stamp<T extends object>(env: Env, rec: T & { id?: string; createdAt?: string }, existing?: Rec): T & Rec {
  return { ...(existing || {}), ...rec, id: rec.id || existing?.id || env.uuid(), createdAt: existing?.createdAt || rec.createdAt || env.now, updatedAt: env.now } as T & Rec;
}

export function find<T extends Rec>(list: T[], id: string | undefined): T {
  const rec = id ? list.find((x) => x.id === id) : undefined;
  if (!rec) throw new ValidationError('Élément introuvable.');
  return rec;
}

export function applyChange(data: FinanceData, change: Change): FinanceData {
  if (change.wipe) return emptyData();
  if (change.replace) return { ...structuredClone(change.replace.data), meta: { ...change.replace.meta } } as FinanceData;
  const next: FinanceData = { ...data, meta: change.meta ? { ...data.meta, ...change.meta } : data.meta };
  const touched = new Set<StoreName>([...change.puts.map((p) => p.store), ...change.deletes.map((d) => d.store)]);
  for (const store of touched) {
    let list = [...(data[store] as Rec[])];
    for (const { store: s, rec } of change.puts) {
      if (s !== store) continue;
      const i = list.findIndex((x) => x.id === rec.id);
      if (i >= 0) list[i] = rec;
      else list.push(rec);
    }
    const removed = new Set(change.deletes.filter((d) => d.store === store).map((d) => d.id));
    if (removed.size) list = list.filter((x) => !removed.has(x.id));
    (next as unknown as Record<StoreName, Rec[]>)[store] = list;
  }
  return next;
}

// Moves an item up (-1) or down (+1) among the active items of the same list, renumbering them.
export function reorderChange(list: (Rec & { order?: number; archived?: boolean; kind?: string })[], store: StoreName, id: string, delta: number, env: Env): Change {
  const change = newChange();
  const item = find(list, id);
  const siblings = list.filter((x) => !x.archived && (store !== 'categories' || x.kind === item.kind)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const from = siblings.findIndex((x) => x.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= siblings.length) return change;
  [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
  siblings.forEach((s, i) => { if (s.order !== i) change.puts.push({ store, rec: stamp(env, { ...s, order: i }, s) }); });
  return change;
}

export function makeEnv(today: string, now: string, uuid: () => string): Env {
  return { today, now, uuid };
}
