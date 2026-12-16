/* Daily Hidayat service worker — offline-first.
   VERSION and SHELL_FILES are rewritten by `npm run stamp` (scripts/stamp.mjs). */
/*STAMP:BEGIN*/
const VERSION = '66c19bf9a0';
const SHELL_FILES = ["./","_headers","config.json","css/app.css","fonts/amiri-quran-arabic-400-normal.woff2","fonts/amiri-quran-latin-400-normal.woff2","fonts/noto-naskh-arabic-arabic-400-normal.woff2","fonts/noto-naskh-arabic-arabic-700-normal.woff2","fonts/noto-naskh-arabic-latin-400-normal.woff2","fonts/noto-nastaliq-urdu-arabic-400-normal.woff2","fonts/noto-nastaliq-urdu-arabic-700-normal.woff2","fonts/noto-nastaliq-urdu-latin-400-normal.woff2","fonts/scheherazade-new-arabic-400-normal.woff2","fonts/scheherazade-new-arabic-700-normal.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","index.html","js/app.js","js/audio.js","js/backup.js","js/data.js","js/db.js","js/engine.js","js/notify.js","js/search.js","js/settings.js","js/share.js","js/util.js","js/views.js","manifest.webmanifest"];
/*STAMP:END*/
const SHELL = `hidayat-shell-${VERSION}`, DATA = 'hidayat-data', DATA_FILES = ['data/quran.json', 'data/hadith.json', 'data/reflections.json', 'data/duas.json', 'data/meta.json'];
const abs = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(async (f) => { const r = await fetch(new Request(abs(f), { cache: 'reload' })); if (!r.ok) throw new Error(f + ' ' + r.status); await shell.put(abs(f), r); }));
    // Content database: always refresh on a new service-worker version (best effort — old copy is kept if offline)
    const data = await caches.open(DATA);
    await Promise.all(DATA_FILES.map(async (f) => { try { const r = await fetch(new Request(abs(f), { cache: 'reload' })); if (r.ok) await data.put(abs(f), r); } catch {} }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('hidayat-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== location.origin) return; // audio CDN etc. go straight to network
  if (u.pathname.includes('/data/')) { e.respondWith(networkFirst(req, DATA)); return; }
  if (req.mode === 'navigate') { e.respondWith((async () => (await caches.match(abs('index.html'), { cacheName: SHELL })) || fetch(req).catch(() => caches.match(abs('index.html'))))()); return; }
  e.respondWith(staleWhileRevalidate(req));
});
// Data: revalidate with the server when online (cheap 304 if unchanged), fall back to the stored copy when offline.
async function networkFirst(req, name) {
  const c = await caches.open(name);
  try { const r = await fetch(new Request(req.url, { cache: 'no-cache' })); if (r.ok) { c.put(req.url, r.clone()); return r; } } catch {}
  return (await c.match(req.url, { ignoreSearch: true })) || Response.error();
}
async function cacheFirst(req, name) {
  const c = await caches.open(name); const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit;
  const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r;
}
async function staleWhileRevalidate(req) {
  const c = await caches.open(SHELL); const hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
  return hit || (await net) || Response.error();
}

/* ---- notifications ---- */
const BODY = 'آج کی قرآنی آیت اور صحیح حدیث تیار ہیں · Today’s Quranic verse and Sahih Hadith are available.';
function idb(store, key, val) {
  return new Promise((res, rej) => {
    const o = indexedDB.open('daily-hidayat', 1);
    o.onupgradeneeded = () => ['kv', 'bookmarks', 'days'].forEach((s) => { if (!o.result.objectStoreNames.contains(s)) o.result.createObjectStore(s); });
    o.onerror = () => rej(o.error);
    o.onsuccess = () => { const t = o.result.transaction(store, val === undefined ? 'readonly' : 'readwrite'); const s = t.objectStore(store); const r = val === undefined ? s.get(key) : s.put(val, key); t.oncomplete = () => res(r.result); t.onerror = () => rej(t.error); };
  });
}
const localKey = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const notifyNow = () => self.registration.showNotification('Daily Hidayat', { body: BODY, tag: 'daily-hidayat', renotify: true, lang: 'ur', dir: 'rtl', icon: abs('icons/icon-192.png'), badge: abs('icons/icon-192.png'), data: { url: abs('./') } });

self.addEventListener('periodicsync', (e) => {
  if (e.tag !== 'daily-hidayat-reminder') return;
  e.waitUntil((async () => {
    const cfg = await idb('kv', 'notify'); if (!cfg?.on) return;
    const [h, m] = cfg.time.split(':').map(Number), now = new Date();
    if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;      // not time yet today
    if ((await idb('kv', 'notifyLast')) === localKey()) return;              // already reminded today
    await notifyNow(); await idb('kv', 'notifyLast', localKey());
  })());
});
self.addEventListener('push', (e) => { e.waitUntil(notifyNow()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const target = e.notification.data?.url || abs('./');
    for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.url.startsWith(abs('./')) && 'focus' in c) return c.focus();
    return clients.openWindow(target);
  })());
});
