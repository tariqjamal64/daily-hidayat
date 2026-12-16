// Local, on-device storage (IndexedDB). No accounts, no servers, no analytics.
// Stores: kv (settings & small values), bookmarks, days (selection history + short schedule).
const NAME = 'daily-hidayat', VERSION = 1, STORES = ['kv', 'bookmarks', 'days'];
let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('IndexedDB unavailable'));
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => STORES.forEach((s) => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}
// In-memory + localStorage fallback so the app still works in restricted private modes.
const mem = Object.fromEntries(STORES.map((s) => [s, new Map()]));
let useMem = false;
function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode); const os = t.objectStore(store);
    let out; const req = fn(os); if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
  }));
}
async function guard(fn, fb) { if (useMem) return fb(); try { return await fn(); } catch (e) { console.warn('IndexedDB failed, using memory store', e); useMem = true; return fb(); } }

export const get = (store, key) => guard(() => tx(store, 'readonly', (s) => s.get(key)), () => mem[store].get(key));
export const set = (store, key, val) => guard(() => tx(store, 'readwrite', (s) => s.put(val, key)), () => { mem[store].set(key, val); });
export const del = (store, key) => guard(() => tx(store, 'readwrite', (s) => s.delete(key)), () => { mem[store].delete(key); });
export const clear = (store) => guard(() => tx(store, 'readwrite', (s) => s.clear()), () => { mem[store].clear(); });
export async function all(store) {
  return guard(() => open().then((db) => new Promise((res, rej) => {
    const out = []; const t = db.transaction(store, 'readonly'); const c = t.objectStore(store).openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); };
    c.onerror = () => rej(c.error);
  })), () => [...mem[store].entries()]);
}
export async function persist() { try { return await navigator.storage?.persist?.(); } catch { return false; } }
