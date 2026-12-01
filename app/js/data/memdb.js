import { STORES } from './schema.js';

// In-memory adapter with the same contract as the IndexedDB one (used by tests).
export function createMemAdapter(seed = {}) {
  const clone = (x) => structuredClone(x);
  const fill = (data = {}) => Object.fromEntries(STORES.map((s) => [s, new Map((data[s] || []).map((o) => [o.id, clone(o)]))]));
  let stores = fill(seed);
  let meta = clone(seed.meta || {});
  return {
    async open() {},
    async getAll(store) {
      return [...stores[store].values()].map(clone);
    },
    async put(store, obj) {
      stores[store].set(obj.id, clone(obj));
    },
    async delete(store, id) {
      stores[store].delete(id);
    },
    async getMeta() {
      return clone(meta);
    },
    async setMeta(key, value) {
      meta[key] = clone(value);
    },
    async replaceAll(data, newMeta = {}) {
      stores = fill(data);
      meta = clone(newMeta);
    },
    async clearAll() {
      stores = fill();
      meta = {};
    },
    close() {},
  };
}
