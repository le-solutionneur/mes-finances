import { SCHEMA_VERSION, STORES } from './schema.js';

const ALL = [...STORES, 'meta'];

function migrate(db, oldVersion) {
  if (oldVersion < 1) {
    for (const s of STORES) db.createObjectStore(s, { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'key' });
  }
}

function request(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

// IndexedDB adapter: one object store per entity, plus a key–value 'meta' store.
export function createIdbAdapter(name = 'mes-finances') {
  let db = null;

  function run(stores, mode, work) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(stores, mode);
      let result;
      Promise.resolve(work(t)).then((r) => { result = r; }, reject);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Transaction annulée'));
    });
  }

  return {
    open() {
      return new Promise((resolve, reject) => {
        if (!globalThis.indexedDB) {
          reject(new Error('IndexedDB indisponible'));
          return;
        }
        const r = indexedDB.open(name, SCHEMA_VERSION);
        r.onupgradeneeded = (e) => migrate(r.result, e.oldVersion);
        r.onsuccess = () => {
          db = r.result;
          db.onversionchange = () => db.close();
          resolve();
        };
        r.onerror = () => reject(r.error);
      });
    },
    getAll(store) {
      return run([store], 'readonly', (t) => request(t.objectStore(store).getAll()));
    },
    put(store, obj) {
      return run([store], 'readwrite', (t) => { t.objectStore(store).put(obj); });
    },
    delete(store, id) {
      return run([store], 'readwrite', (t) => { t.objectStore(store).delete(id); });
    },
    async getMeta() {
      const rows = await run(['meta'], 'readonly', (t) => request(t.objectStore('meta').getAll()));
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    },
    setMeta(key, value) {
      return run(['meta'], 'readwrite', (t) => { t.objectStore('meta').put({ key, value }); });
    },
    replaceAll(data, meta = {}) {
      return run(ALL, 'readwrite', (t) => {
        for (const s of STORES) {
          const os = t.objectStore(s);
          os.clear();
          for (const o of data[s] || []) os.put(o);
        }
        const ms = t.objectStore('meta');
        ms.clear();
        for (const [key, value] of Object.entries(meta)) ms.put({ key, value });
      });
    },
    clearAll() {
      return run(ALL, 'readwrite', (t) => {
        for (const s of ALL) t.objectStore(s).clear();
      });
    },
    close() {
      if (db) db.close();
      db = null;
    },
  };
}
