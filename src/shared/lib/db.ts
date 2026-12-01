// IndexedDB adapter — same database, version and stores as v1, so existing data keeps working.
import { emptyData, SCHEMA_VERSION, STORES, StorageError, type Change, type FinanceData, type Meta } from './finance';

const ALL = [...STORES, 'meta'] as const;
const OPEN_TIMEOUT_MS = 8000;

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export interface Db {
  loadAll(): Promise<FinanceData>;
  apply(change: Change): Promise<void>;
  close(): void;
}

export function createDb(name = 'mes-finances'): Db {
  let dbPromise: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (!dbPromise) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        if (!globalThis.indexedDB) return reject(new Error('IndexedDB indisponible'));
        // A storage that never answers must end on the error screen, not on a blank page.
        const timer = setTimeout(() => reject(new Error('Stockage bloqué')), OPEN_TIMEOUT_MS);
        const r = indexedDB.open(name, SCHEMA_VERSION);
        r.onupgradeneeded = (e) => {
          const db = r.result;
          if (e.oldVersion < 1) {
            for (const s of STORES) db.createObjectStore(s, { keyPath: 'id' });
            db.createObjectStore('meta', { keyPath: 'key' });
          }
        };
        r.onsuccess = () => {
          clearTimeout(timer);
          r.result.onversionchange = () => r.result.close();
          resolve(r.result);
        };
        r.onerror = () => { clearTimeout(timer); reject(r.error); };
      }).catch((e) => {
        dbPromise = null;
        throw new StorageError("Impossible d'accéder au stockage de l'appareil.", e);
      });
    }
    return dbPromise;
  }

  return {
    async loadAll() {
      const db = await open();
      try {
        const t = db.transaction([...ALL], 'readonly');
        const data = emptyData();
        for (const s of STORES) (data as unknown as Record<string, unknown[]>)[s] = await request(t.objectStore(s).getAll());
        const rows = await request(t.objectStore('meta').getAll()) as { key: string; value: unknown }[];
        data.meta = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Meta;
        return data;
      } catch (e) {
        throw new StorageError("Impossible d'accéder au stockage de l'appareil.", e);
      }
    },

    // Every write of a command in ONE transaction: all or nothing.
    async apply(change) {
      const db = await open();
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction([...ALL], 'readwrite');
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('Transaction annulée'));
        try {
          if (change.wipe || change.replace) for (const s of ALL) t.objectStore(s).clear();
          if (change.replace) {
            for (const s of STORES) for (const rec of change.replace.data[s] as object[]) t.objectStore(s).put(rec);
            for (const [key, value] of Object.entries(change.replace.meta)) t.objectStore('meta').put({ key, value });
          }
          for (const { store, rec } of change.puts) t.objectStore(store).put(rec);
          for (const { store, id } of change.deletes) t.objectStore(store).delete(id);
          for (const [key, value] of Object.entries(change.meta || {})) t.objectStore('meta').put({ key, value });
        } catch (e) {
          t.abort();
          reject(e);
        }
      });
    },

    close() {
      dbPromise?.then((db) => db.close()).catch(() => {});
      dbPromise = null;
    },
  };
}
