import * as db from './db.js';

export const DEFAULTS = {
  translation: 'kanz',            // 'kanz' (Kanz-ul-Iman) | 'jalandhari' (Fateh Muhammad Jalandhari)
  arabicStyle: 'madani',          // 'madani' (Amiri Quran) | 'scheherazade' | 'indopak' (your own Indo-Pak font)
  arabicSize: 36, urduSize: 22,   // px
  theme: 'auto',                  // 'auto' | 'light' | 'dark'
  reciter: 'ar.alafasy',
  cacheAudio: true,
  quranMode: 'shuffle',           // 'shuffle' (no repeats until the pool is exhausted) | 'sequential' | 'random'
  quranLength: 'balanced',        // 'balanced' (5–60 words) | 'short' (<=25) | 'any'
  quranSeqSurah: 1,               // sequential mode: first surah to read
  hadithMode: 'shuffle',
  hadithCollection: 'both',       // 'both' | 'bukhari' | 'muslim'
  seqStart: null,                 // date key when sequential reading was (re)started
  hijriOffset: 0,                 // -2..+2 days
  showReflection: true,
  notify: false, notifyTime: '06:30',
};
export const RECITERS = [
  ['ar.alafasy', 'Mishary Rashid Alafasy', 'مشاری راشد العفاسی', 128],
  ['ar.husary', 'Mahmoud Khalil Al-Husary', 'محمود خلیل الحصری', 128],
  ['ar.minshawi', 'Muhammad Siddiq Al-Minshawi', 'محمد صدیق المنشاوی', 128],
  ['ar.abdulbasitmurattal', 'Abdul Basit Abdus-Samad', 'عبد الباسط عبد الصمد', 192],
  ['ar.abdurrahmaansudais', 'Abdur-Rahman As-Sudais', 'عبد الرحمٰن السدیس', 192],
  ['ar.saoodshuraym', 'Saud Ash-Shuraim', 'سعود الشریم', 64],
  ['ar.mahermuaiqly', 'Maher Al-Muaiqly', 'ماہر المعیقلی', 128],
  ['ar.hudhaify', 'Ali Al-Hudhaify', 'علی الحذیفی', 128],
  ['ar.ahmedajamy', 'Ahmed Al-Ajamy', 'احمد العجمی', 128],
];
export const TRANSLATIONS = {
  kanz: { name: 'کنز الایمان', en: 'Kanz-ul-Iman', author: 'امام احمد رضا خان', authorEn: 'Imam Ahmed Raza Khan', col: 6 },
  jalandhari: { name: 'فتح محمد جالندھری', en: 'Fateh Muhammad Jalandhari', author: 'مولانا فتح محمد جالندھری', authorEn: 'Maulana Fateh Muhammad Jalandhari', col: 7 },
};

export let settings = { ...DEFAULTS };
const listeners = new Set();
export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export async function load() {
  const saved = (await db.get('kv', 'settings')) || {};
  settings = { ...DEFAULTS, ...saved };
  mirror();
  return settings;
}
function mirror() {
  // small copy in localStorage so the theme/sizes apply before the first paint
  try { localStorage.setItem('dh-prefs', JSON.stringify({ theme: settings.theme, arabicStyle: settings.arabicStyle, arabicSize: settings.arabicSize, urduSize: settings.urduSize })); } catch {}
}
export async function update(patch) {
  const prev = settings;
  settings = { ...settings, ...patch };
  await db.set('kv', 'settings', settings); mirror();
  applyAppearance();
  listeners.forEach((fn) => fn(settings, prev, patch));
}
export function applyAppearance() {
  const r = document.documentElement;
  if (settings.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = settings.theme;
  r.dataset.arabic = settings.arabicStyle;
  r.style.setProperty('--ar-size', settings.arabicSize + 'px');
  r.style.setProperty('--ur-size', settings.urduSize + 'px');
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.getElementById('meta-theme')?.setAttribute('content', dark ? '#0c1714' : '#0b5d4b');
}

/** Load a user-supplied Indo-Pak Quran font (stored on the device) so the 'indopak' style can use it. */
export async function loadCustomFont() {
  const saved = await db.get('kv', 'customFont');
  if (!saved) return null;
  try { const f = new FontFace('HidayatCustomArabic', saved.buf); await f.load(); document.fonts.add(f); return saved.name; }
  catch (e) { console.warn('custom font failed', e); return null; }
}
export async function saveCustomFont(file) {
  const buf = await file.arrayBuffer();
  const f = new FontFace('HidayatCustomArabic', buf); await f.load(); // throws if it is not a valid font
  document.fonts.add(f); await db.set('kv', 'customFont', { name: file.name, buf });
  return file.name;
}
export async function clearCustomFont() { await db.del('kv', 'customFont'); }
