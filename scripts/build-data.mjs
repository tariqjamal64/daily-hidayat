#!/usr/bin/env node
// Builds public/data/*.json from the verified upstream datasets.
//   node scripts/build-data.mjs            (uses raw/ cache if present, otherwise downloads)
//   node scripts/build-data.mjs --refresh  (re-download everything)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { arSkeleton, urKey, cleanDisplay } from './lib/text.mjs';
import { NARRATORS } from './lib/narrators.mjs';
import * as M from './lib/meta.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'raw');
const OUT = path.join(ROOT, 'public', 'data');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
const refresh = process.argv.includes('--refresh');

const HADITH_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
const SOURCES = {
  'q-quran-uthmani.json': 'https://api.alquran.cloud/v1/quran/quran-uthmani',
  'q-ur.kanzuliman.json': 'https://api.alquran.cloud/v1/quran/ur.kanzuliman',
  'q-ur.jalandhry.json': 'https://api.alquran.cloud/v1/quran/ur.jalandhry',
  'ara-bukhari.json': `${HADITH_CDN}/ara-bukhari.min.json`,
  'urd-bukhari.json': `${HADITH_CDN}/urd-bukhari.min.json`,
  'ara-muslim.json': `${HADITH_CDN}/ara-muslim.min.json`,
  'urd-muslim.json': `${HADITH_CDN}/urd-muslim.min.json`,
};
async function load(name) {
  const f = path.join(RAW, name);
  if (refresh || !fs.existsSync(f)) {
    console.log('downloading', SOURCES[name]);
    const r = await fetch(SOURCES[name]);
    if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

// ------------------------------------------------------------------ Quran
// Documented corrections (see README "Data corrections"). In these two ayahs the API's Uthmani text spells
// "صاحبي" with an extra alef-maqsura letter (صَىٰحِبَىِ) while the Madinah mushaf and the independent
// second source (quran-json) read صَٰحِبَيِ. The word is replaced; nothing else is touched.
const PATCHES = {
  '12:39': ['يَٰصَىٰحِبَىِ', 'يَٰصَٰحِبَيِ'],
  '12:41': ['يَٰصَىٰحِبَىِ', 'يَٰصَٰحِبَيِ'],
};

// The API prefixes ayah 1 of every surah (except 1 and 9) with the Bismillah; it is not part of the ayah.
function stripBismillah(text) {
  const words = text.split(' ');
  if (arSkeleton(words.slice(0, 4).join(' ')) !== 'بسم الله الرحمن الرحيم') return null;
  return words.slice(4).join(' ');
}
async function buildQuran() {
  const [ar, kanz, jal] = await Promise.all(['q-quran-uthmani.json', 'q-ur.kanzuliman.json', 'q-ur.jalandhry.json'].map(load));
  const A = ar.data.surahs, K = kanz.data.surahs, J = jal.data.surahs;
  if (A.length !== 114 || K.length !== 114 || J.length !== 114) throw new Error('unexpected surah count');
  const surahs = [], ayahs = [];
  A.forEach((s, i) => {
    const n = s.number;
    const nameAr = s.name.replace(/^﻿?سُورَةُ\s*/, '').replace(/^﻿?سورة\s*/, '');
    surahs.push([n, nameAr, M.SURAH_UR[i], s.englishName, s.englishNameTranslation, s.revelationType === 'Meccan' ? 'M' : 'D', s.ayahs.length]);
    s.ayahs.forEach((a, j) => {
      if (K[i].ayahs[j].numberInSurah !== a.numberInSurah || J[i].ayahs[j].numberInSurah !== a.numberInSurah) throw new Error(`misaligned ${n}:${a.numberInSurah}`);
      let text = a.text.replace(/^﻿/, '');
      if (a.numberInSurah === 1 && n !== 1 && n !== 9) {
        const rest = stripBismillah(text);
        if (rest === null || !rest.trim()) throw new Error(`expected bismillah prefix at ${n}:1`);
        text = rest;
      }
      const patch = PATCHES[`${n}:${a.numberInSurah}`];
      if (patch) {
        if (!text.includes(patch[0])) throw new Error(`patch for ${n}:${a.numberInSurah} no longer applies`);
        text = text.replace(patch[0], patch[1]);
      }
      ayahs.push([n, a.numberInSurah, a.number, a.juz, a.page, text.trim(), K[i].ayahs[j].text.trim(), J[i].ayahs[j].text.trim()]);
    });
  });
  return { v: 1, s: surahs, a: ayahs };
}

// ----------------------------------------------------------------- Hadith
const REF_ONLY = /بهذا الاسناد|نحوه|مثله|بمثل|بمعني|نحو حديث|مثل حديث|بمثله/; // tested on arSkeleton()
const PROPHET_AR = /(رسول الله|النبي|صلي الله عليه وسلم)/; // tested on arSkeleton()
// Urdu text that only says "same chain / same as the previous hadith" is incomplete on its own -> excluded.
const UR_REF_ONLY = /سابقہ\s*سند|اسی\s*سند|مذکورہ\s*سند|پچھلی\s*سند|گزشتہ\s*سند|کے\s*مانند|کی\s*طرح\s*(روایت|حدیث)|باقی\s*ماندہ/;
const PROPHET_UR = /صلی\s*اللہ\s*علیہ\s*(و\s*)?سلم|ﷺ/;
const RADI_UR = /رضی\s*اللہ\s*(تعالیٰ\s*)?عن(ہ|ہا|ہم|ہما)|\u0613/g;

function muslimNumber(raw) {
  const s = String(raw);
  if (!s.includes('.')) return s;
  const [i, f] = s.split('.');
  const idx = parseInt(f.padEnd(2, '0'), 10);
  if (!(idx >= 1 && idx <= 26)) return null;
  return i + String.fromCharCode(96 + idx);
}
function tidyArabic(t) {
  t = t.replace(/[‎‏﻿]/g, '').replace(/\s+/g, ' ').trim();
  const q = (t.match(/"/g) || []).length;
  if (q > 0 && q % 2 === 0) { let k = 0; t = t.replace(/"/g, () => (k++ % 2 === 0 ? '«' : '»')); }
  return t.replace(/\s*\.\s*(?=«|»|$)/g, ' ').replace(/\s+/g, ' ').trim() === '' ? t : t.replace(/ +([،.؟!:؛»])/g, '$1').replace(/«\s+/g, '«').replace(/\s+»/g, '»');
}
function tidyUrdu(t) { return t.replace(/[\u200B\u200C]/g, ' ').replace(/[\u200D-\u200F\uFEFF]/g, '').replace(/\s+/g, ' ').replace(/ ([،۔؟!:؛])/g, '$1').replace(/ کا:/g, ' کہا:').trim(); }
// ^ Data correction: the source text has "کا:" (missing ہ) where "کہا:" ("said:") is meant; "کا" can never directly precede a colon.

// All Arabic matching is done on the diacritic-free "skeleton" of the text, so the different spellings of the
// honorific (رَضِيَ اللَّهُ عَنْهُ / رضى الله عنه / ـ رضى الله عنها ـ) are all recognised.
const RADI_SK = /رض[يى] الله عن(ه|ها|هما|هم)/;
const PROPHET_SK = /(رسول الله|النبي)/;

// Window of text that must end with the Companion's name.
function bestNameInWindow(win, maxGap) {
  let best = null;
  for (const n of NARRATORS) {
    const re = new RegExp(n.ar.source, 'g');
    let x, end = -1, len = 0;
    while ((x = re.exec(win))) { end = x.index + x[0].length; len = x[0].length; if (x[0].length === 0) re.lastIndex++; }
    if (end < 0 || win.length - end > maxGap) continue;
    if (!best || end > best.end || (end === best.end && len > best.len)) best = { n, end, len };
  }
  return best ? { id: best.n.id } : null;
}
function narratorFromArabic(arText) {
  const sk = arSkeleton(arText);
  const m = RADI_SK.exec(sk);
  const p = PROPHET_SK.exec(sk);
  if (!p || p.index < 8) return null;
  if (!m || m.index > p.index) {
    // No honorific before the Prophet ﷺ is mentioned (typical for Sahih Muslim): the Companion is the name that
    // stands immediately before the first mention of the Prophet ("... عَنْ أَبِي هُرَيْرَةَ، قَالَ قَالَ رَسُولُ اللَّهِ").
    return bestNameInWindow(sk.slice(Math.max(0, p.index - 90), p.index), 14);
  }
  // Companion-from-Companion chains ("عن X رضي الله عنه عن Y رضي الله عنه"): ambiguous -> skip.
  const after = sk.slice(m.index + m[0].length, m.index + m[0].length + 80);
  if (/^ ?(عن|ان) (\S+ ){0,5}\S+ رض[يى] الله عن/.test(after)) return { ambiguous: true };
  const found = bestNameInWindow(sk.slice(Math.max(0, m.index - 60), m.index), 3);
  if (!found) return null;
  // The Prophet ﷺ must be mentioned right after the Companion (no further chain link in between).
  const pm = PROPHET_SK.exec(sk.slice(m.index + m[0].length));
  if (!pm || pm.index > 45) return null;
  return found;
}

function narratorFromUrdu(ur) {
  RADI_UR.lastIndex = 0;
  const m = RADI_UR.exec(ur); // first Companion marker
  if (!m) return null;
  const before = urKey(ur.slice(Math.max(0, m.index - 80), m.index));
  let best = null;
  for (const n of NARRATORS) for (const v of n.ur) {
    const k = urKey(v);
    if (before.endsWith(k) && (!best || k.length > best.len)) best = { id: n.id, len: k.length };
  }
  return best ? best.id : null;
}

/** A narrator is only assigned when the Arabic isnad AND the Urdu translation independently agree. */
function findNarrator(ur, arRaw) {
  const a = narratorFromArabic(arRaw);
  if (!a || a.ambiguous) return null;
  const u = narratorFromUrdu(ur);
  return u && u === a.id ? u : null;
}

function buildCollection(coll, arJson, urJson) {
  const ah = new Map(), uh = new Map(), dup = new Set();
  for (const h of arJson.hadiths) { if (ah.has(h.hadithnumber)) dup.add(h.hadithnumber); ah.set(h.hadithnumber, h); }
  for (const h of urJson.hadiths) uh.set(h.hadithnumber, h);
  const out = [], stats = { total: ah.size, noUrdu: 0, refOnly: 0, tooLong: 0, tooShort: 0, noProphet: 0, noNarrator: 0, dup: dup.size, accepted: 0 };
  for (const [num, a] of ah) {
    if (dup.has(num) || !Number.isInteger(num) || (coll === 'muslim' && a.arabicnumber == null)) continue;
    const u = uh.get(num);
    if (!u || !u.text.trim() || !a.text.trim()) { stats.noUrdu++; continue; }
    if (a.reference?.book == null || !a.reference?.hadith) continue;
    if (REF_ONLY.test(arSkeleton(a.text))) { stats.refOnly++; continue; }
    const ar = tidyArabic(a.text), ur = tidyUrdu(u.text);
    if (UR_REF_ONLY.test(ur)) { stats.refOnly++; continue; }
    if (ar.length < 70 || ur.length < 70) { stats.tooShort++; continue; }
    if (ar.length > 1000 || ur.length > 1800) { stats.tooLong++; continue; }
    if (!PROPHET_AR.test(arSkeleton(ar))) { stats.noProphet++; continue; }
    const nar = findNarrator(ur, a.text);
    if (!nar) { stats.noNarrator++; continue; }
    let display = String(num);
    if (coll === 'muslim') { display = muslimNumber(a.arabicnumber); if (!display) continue; }
    const book = a.reference.book;
    out.push({ c: coll === 'bukhari' ? 'b' : 'm', n: display, id: (coll === 'bukhari' ? 'b' : 'm') + ':' + display, b: book, bh: a.reference.hadith, nar, ar, ur });
    stats.accepted++;
  }
  return { out, stats };
}

async function buildHadith() {
  const [ab, ub, am, um] = await Promise.all(['ara-bukhari.json', 'urd-bukhari.json', 'ara-muslim.json', 'urd-muslim.json'].map(load));
  const B = buildCollection('bukhari', ab, ub), Mu = buildCollection('muslim', am, um);
  const books = {
    b: Object.fromEntries(Object.entries(ab.metadata.sections).filter(([k]) => +k > 0).map(([k, v]) => [k, { en: v.trim(), ur: M.BUKHARI_BOOKS_UR[+k] }])),
    m: Object.fromEntries(Object.entries(am.metadata.sections).map(([k, v]) => [k, { en: v.trim(), ur: M.MUSLIM_BOOKS_UR[+k] }])),
  };
  for (const [c, bs] of Object.entries(books)) for (const [k, v] of Object.entries(bs)) if (!v.ur) throw new Error(`missing Urdu book title ${c}:${k}`);
  const used = new Set([...B.out, ...Mu.out].map((h) => h.nar));
  const narrators = Object.fromEntries(NARRATORS.filter((n) => used.has(n.id)).map((n) => [n.id, { ar: n.nameAr, ur: n.nameUr, en: n.en, rz: ['aisha', 'umm_salama'].includes(n.id) ? 'رضی اللہ عنہا' : 'رضی اللہ عنہ' }]));
  const themes = { b: M.BUKHARI_THEME, m: M.MUSLIM_THEME };
  const hadiths = [...B.out, ...Mu.out];
  return { data: { v: 1, books, narrators, themes, h: hadiths }, stats: { bukhari: B.stats, muslim: Mu.stats } };
}

function sha(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

const quran = await buildQuran();
fs.writeFileSync(path.join(OUT, 'quran.json'), JSON.stringify(quran));
const { data: hadith, stats } = await buildHadith();
fs.writeFileSync(path.join(OUT, 'hadith.json'), JSON.stringify(hadith));
fs.writeFileSync(path.join(OUT, 'reflections.json'), JSON.stringify({ v: 1, hadith: M.REFLECTIONS_UR, quran: M.QURAN_PROMPTS_UR }));
const meta = {
  version: new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.1',
  generated: new Date().toISOString(),
  counts: { surahs: quran.s.length, ayahs: quran.a.length, hadith: hadith.h.length, bukhari: hadith.h.filter((h) => h.c === 'b').length, muslim: hadith.h.filter((h) => h.c === 'm').length },
  hadithFilterStats: stats,
  sha256: Object.fromEntries(['quran.json', 'hadith.json', 'reflections.json'].map((f) => [f, sha(path.join(OUT, f))])),
};
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta.counts), JSON.stringify(stats));
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(2) + ' MB');
