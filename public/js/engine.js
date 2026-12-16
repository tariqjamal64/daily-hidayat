// Daily content selection engine.
// Guarantees: (1) deterministic for a given local date + settings, (2) stored in IndexedDB the first time it is
// computed, so re-opening the app (or changing settings) never changes today's content, (3) no repeats inside a
// cycle in "shuffle" mode.
import * as data from './data.js';
import * as db from './db.js';
import { settings } from './settings.js';
import { dateKey, dayNum, addDays, hash32, mulberry32 } from './util.js';

const EPOCH = dayNum('2025-01-01');
export const SCHEDULE_DAYS = 7; // "upcoming" content is only shown once it has been scheduled (today + 7 days)
const mod = (a, n) => ((a % n) + n) % n;

const permCache = new Map();
function perm(tag, n, cycle) {
  const k = `${tag}:${n}:${cycle}`;
  if (permCache.has(k)) return permCache.get(k);
  const rng = mulberry32(hash32(`daily-hidayat/${tag}/${n}/${cycle}`));
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (permCache.size > 20) permCache.clear();
  permCache.set(k, a); return a;
}

function pickIndex(tag, mode, n, key, seqStart, seqOffset) {
  const dn = dayNum(key);
  if (mode === 'sequential') return mod(seqOffset + (dn - dayNum(seqStart)), n);
  if (mode === 'random') return Math.floor(mulberry32(hash32(`${tag}/random/${key}`))() * n);
  const rel = dn - EPOCH, cycle = Math.floor(rel / n);
  return perm(tag, n, cycle)[mod(rel, n)];
}

/** Compute (without storing) the selection for `key` under the given settings. */
export function compute(key, s = settings) {
  const seqStart = s.seqStart || key;
  const qPool = data.quranPool(s.quranLength);
  let qOffset = 0;
  if (s.quranMode === 'sequential') { const i = qPool.findIndex((i) => data.D.quran.a[i][0] >= s.quranSeqSurah); qOffset = Math.max(0, i); }
  const qi = qPool[pickIndex('quran', s.quranMode, qPool.length, key, seqStart, qOffset)];
  const hPool = data.hadithPool(s.hadithCollection);
  const hid = hPool[pickIndex('hadith:' + s.hadithCollection, s.hadithMode, hPool.length, key, seqStart, 0)];
  return { q: data.D.quran.a[qi][2], h: hid };
}

/** Selection for a date: stored value if present, otherwise computed and stored (so it stays fixed). */
export async function forDate(key) {
  const stored = await db.get('days', key);
  if (stored && data.ayahByGlobal(stored.q) && data.hadithById(stored.h)) return stored;
  const sel = { ...compute(key), at: Date.now(), sig: sig() };
  await db.set('days', key, sel);
  return sel;
}
const sig = () => [settings.quranMode, settings.quranLength, settings.hadithMode, settings.hadithCollection].join('|');

/** Make sure today and the next days are scheduled; returns the last scheduled date key. */
export async function ensureSchedule(today = dateKey()) {
  for (let i = 0; i <= SCHEDULE_DAYS; i++) await forDate(addDays(today, i));
  return addDays(today, SCHEDULE_DAYS);
}
/** Forget scheduled (future) days — used when preferences change; today and the past are never touched. */
export async function resetFuture(today = dateKey(), includeToday = false) {
  const t = dayNum(today);
  for (const [k] of await db.all('days')) { const n = dayNum(k); if (n > t || (includeToday && n === t)) await db.del('days', k); }
}
