import { createStore } from '../js/store.js';

export function memoryLocal() {
  const map = new Map();
  const local = {
    full: false,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) { if (local.full) throw new Error('QuotaExceededError'); map.set(k, String(v)); },
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()],
  };
  return local;
}

export const blockedLocal = () => {
  const no = () => { throw new Error('SecurityError'); };
  return { getItem: no, setItem: no, removeItem: no, keys: no };
};

export function freshStore(local = memoryLocal()) {
  const store = createStore({ local });
  store.load();
  return { store, local };
}

export function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}
