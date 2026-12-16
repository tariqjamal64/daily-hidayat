// Loads the verified local database (public/data/*.json) and exposes lookups.
// Content is always served from the local cache first — the app never depends on a live API to show today's content.
import { url, normAr } from './util.js';
import * as db from './db.js';

export const D = { quran: null, hadith: null, reflections: null, meta: null, duas: null };
const files = ['quran.json', 'hadith.json', 'reflections.json', 'meta.json'];
const CACHE = 'hidayat-data';

async function fetchJSON(name, opts) {
  const r = await fetch(url('data/' + name), opts);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r;
}

export async function loadAll() {
  try {
    const [q, h, r, m] = await Promise.all(files.map(async (f) => (await fetchJSON(f)).json()));
    D.quran = q; D.hadith = h; D.reflections = r; D.meta = m;
    try { D.duas = await (await fetchJSON('duas.json')).json(); } catch { D.duas = null; } // optional section: the rest of the app never depends on it
  } catch (e) {
    const err = new Error('The Quran and Hadith database has not been downloaded to this device yet. Please connect to the internet once and reload.');
    err.cause = e; err.code = 'NO_DATA'; throw err;
  }
  index();
}

let hadithMap, ayahStart, surahMap;
function index() {
  hadithMap = new Map(D.hadith.h.map((h) => [h.id, h]));
  ayahStart = []; let g = 0;
  D.quran.s.forEach((s) => { ayahStart[s[0]] = g; g += s[6]; });
  surahMap = new Map(D.quran.s.map((s) => [s[0], s]));
}
export const surah = (n) => surahMap.get(n);
export const ayahAt = (surahNo, ayahNo) => { const i = (ayahStart[surahNo] ?? -1) + ayahNo - 1; const a = D.quran.a[i]; return a && a[0] === surahNo && a[1] === ayahNo ? a : null; };
export const ayahByGlobal = (g) => D.quran.a[g - 1];
export const hadithById = (id) => hadithMap.get(id);
export const wordCount = (a) => a[5].split(/\s+/).length;

const poolCache = new Map();
/** Indices into quran.a that are eligible for the daily selection. */
export function quranPool(length) {
  const k = 'q:' + length; if (poolCache.has(k)) return poolCache.get(k);
  const out = [];
  D.quran.a.forEach((a, i) => { const w = wordCount(a); if (length === 'any' || (length === 'short' ? w >= 5 && w <= 25 : w >= 5 && w <= 60)) out.push(i); });
  poolCache.set(k, out); return out;
}
export function hadithPool(collection) {
  const k = 'h:' + collection; if (poolCache.has(k)) return poolCache.get(k);
  const c = collection === 'bukhari' ? 'b' : collection === 'muslim' ? 'm' : null;
  const out = D.hadith.h.filter((h) => !c || h.c === c).map((h) => h.id);
  poolCache.set(k, out); return out;
}

export const COLLECTIONS = {
  b: { name: 'Sahih al-Bukhari', ur: 'صحیح بخاری', ar: 'صَحِيحُ الْبُخَارِيِّ', author: 'Imam Muhammad ibn Ismail al-Bukhari (d. 256 AH)', authorUr: 'امام محمد بن اسماعیل بخاری' },
  m: { name: 'Sahih Muslim', ur: 'صحیح مسلم', ar: 'صَحِيحُ مُسْلِمٍ', author: 'Imam Muslim ibn al-Hajjaj (d. 261 AH)', authorUr: 'امام مسلم بن حجاج نیشاپوری' },
};
export function hadithInfo(h) {
  const col = COLLECTIONS[h.c], book = D.hadith.books[h.c][h.b], nar = D.hadith.narrators[h.nar];
  return { col, book, nar, themeKey: D.hadith.themes[h.c][h.b] || 'general' };
}

/** Check for a newer content version and refresh the local copy (called at start-up and when connectivity returns). */
export async function syncData() {
  if (!navigator.onLine) return { updated: false, reason: 'offline' };
  try {
    const fresh = await (await fetchJSON('meta.json', { cache: 'no-store' })).json();
    const known = await db.get('kv', 'dataMeta');
    const current = known?.sha256 || D.meta?.sha256 || {};
    const changed = Object.keys(fresh.sha256).filter((f) => fresh.sha256[f] !== current[f]);
    if (!changed.length) { await db.set('kv', 'dataMeta', fresh); return { updated: false }; }
    const cache = await caches.open(CACHE);
    for (const f of changed) {
      const r = await fetch(url('data/' + f), { cache: 'reload' });
      if (!r.ok) throw new Error(f + ' ' + r.status);
      await cache.put(url('data/' + f), r.clone());
    }
    await cache.put(url('data/meta.json'), new Response(JSON.stringify(fresh), { headers: { 'content-type': 'application/json' } }));
    await db.set('kv', 'dataMeta', fresh);
    return { updated: true, files: changed };
  } catch (e) { return { updated: false, error: e }; }
}
