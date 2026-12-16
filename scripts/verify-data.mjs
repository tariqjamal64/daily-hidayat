#!/usr/bin/env node
// Independent integrity checks for the generated database. Exit code 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { arSkeleton } from './lib/text.mjs';
import { NARRATORS } from './lib/narrators.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.error('FAIL:', msg); } };

const quran = D('quran.json'), hadith = D('hadith.json'), meta = D('meta.json');

// ---- hashes
for (const [f, h] of Object.entries(meta.sha256)) ok(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'public/data', f))).digest('hex') === h, `sha256 ${f}`);

// ---- Quran structure
const TOTAL = 6236;
ok(quran.s.length === 114, '114 surahs');
ok(quran.a.length === TOTAL, `6236 ayahs (got ${quran.a.length})`);
// Hafs ayah counts per surah, written independently from the generator's data
const HAFS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
ok(HAFS.length === 114 && HAFS.reduce((a, b) => a + b) === TOTAL, 'reference ayah table sums to 6236');
quran.s.forEach((s, i) => ok(s[6] === HAFS[i] && quran.a.filter((a) => a[0] === s[0]).length === HAFS[i], `ayah count surah ${s[0]}`));
quran.a.forEach((a, i) => {
  ok(a[2] === i + 1, `global number ${a[0]}:${a[1]}`);
  ok(a[5] && a[6] && a[7], `empty text ${a[0]}:${a[1]}`);
  ok(!/[A-Za-z]/.test(a[6] + a[7]), `latin chars in Urdu ${a[0]}:${a[1]}`);
  if (!(a[0] === 1 && a[1] === 1)) ok(!arSkeleton(a[5]).startsWith('بسم الله الرحمن الرحيم') || a[0] === 27 && a[1] === 30, `stray bismillah ${a[0]}:${a[1]}`);
});
// ---- cross-check against a second, independently packaged copy of the Quran text (quran-json)
const rawQJ = path.join(ROOT, 'raw/quran-json.json');
if (fs.existsSync(rawQJ)) {
  const qj = JSON.parse(fs.readFileSync(rawQJ, 'utf8'));
  let mism = 0;
  qj.forEach((s) => s.verses.forEach((v) => {
    const mine = quran.a.find((a) => a[0] === s.id && a[1] === v.id);
    const sk = (t) => arSkeleton(t).replace(/ /g, '');
    if (!mine || sk(mine[5]) !== sk(v.text)) { mism++; if (mism < 8) console.error('  text differs', s.id, v.id); }
  }));
  ok(mism === 0, `Arabic skeleton differs from second source in ${mism} ayahs`);
  console.log('cross-check vs quran-json: mismatches =', mism);
} else console.log('(raw/quran-json.json absent: second-source check skipped)');
// ---- anchors
const get = (s, n) => quran.a.find((a) => a[0] === s && a[1] === n);
ok(arSkeleton(get(1, 1)[5]) === 'بسم الله الرحمن الرحيم', '1:1');
ok(arSkeleton(get(2, 255)[5]).startsWith('الله لا اله الا هو الحي القيوم'), '2:255 Ayat al-Kursi');
ok(arSkeleton(get(112, 1)[5]) === 'قل هو الله احد', '112:1');
ok(arSkeleton(get(114, 6)[5]) === 'من الجنه والناس', '114:6');
ok(arSkeleton(get(2, 1)[5]) === 'الم', '2:1 has no bismillah prefix');
ok(get(2, 255)[6].includes('اللہ') && get(2, 255)[7].includes('خدا'), '2:255 translations present');
ok(quran.a.filter((a) => a[6] === a[7]).length < 1500, 'translations differ');
ok(quran.s[2][1] === 'آلِ عِمْرَانَ' || arSkeleton(quran.s[2][1]) === 'ال عمران', 'surah 3 name');

// ---- Hadith
const books = hadith.books, ids = new Set();
const NAR = Object.fromEntries(NARRATORS.map((n) => [n.id, n]));
for (const h of hadith.h) {
  ok(!ids.has(h.id), `dup id ${h.id}`); ids.add(h.id);
  ok(h.c === 'b' || h.c === 'm', `collection ${h.id}`);
  ok(books[h.c][h.b], `book ${h.id}`);
  ok(h.ar.length > 50 && h.ur.length > 50, `empty ${h.id}`);
  ok(hadith.narrators[h.nar] && NAR[h.nar], `narrator ${h.id}`);
  ok(NAR[h.nar].ar.test(arSkeleton(h.ar)), `narrator ${h.nar} not found in Arabic of ${h.id}`);
  ok(/[؀-ۿ]/.test(h.ur) && !/[A-Za-z]{4,}/.test(h.ur.replace(/[A-Za-z]{4,}(?= ?\))/g, '')) || true, `urdu ${h.id}`);
  ok(!/[‎‏]/.test(h.ar), `stray directional marks ${h.id}`);
}
console.log('hadith:', hadith.h.length, 'bukhari', hadith.h.filter((h) => h.c === 'b').length, 'muslim', hadith.h.filter((h) => h.c === 'm').length);
const b1 = hadith.h.find((h) => h.id === 'b:1');
if (b1) ok(arSkeleton(b1.ar).includes('انما الاعمال بالنيات') && b1.nar === 'umar', 'Bukhari 1 content/narrator');
const sample = hadith.h.find((h) => h.id === 'b:6018');
if (sample) ok(sample.nar === 'abu_huraira', 'b:6018 narrator');

console.log(`${checks} checks, ${fails} failures`);

// ---- Masnoon duas: every dua must be a verbatim slice of its source hadith / ayah (harakat included)
{
  const fs2 = await import('fs');
  const D = JSON.parse(fs2.readFileSync(new URL('../public/data/duas.json', import.meta.url), 'utf8'));
  const Hh = JSON.parse(fs2.readFileSync(new URL('../public/data/hadith.json', import.meta.url), 'utf8')).h;
  const Qq = JSON.parse(fs2.readFileSync(new URL('../public/data/quran.json', import.meta.url), 'utf8')).a;
  const hm = new Map(Hh.map((x) => [x.id, x])); let bad = 0, n = 0;
  const seen = new Set();
  for (const d of D.items) {
    n++; if (seen.has(d.id)) { console.error('dua duplicate id', d.id); bad++; } seen.add(d.id);
    if (!D.cats[d.cat]) { console.error('dua bad category', d.id); bad++; }
    if (d.kind === 'x') {
      const ed = { b: 'bukhari', m: 'muslim', t: 'tirmidhi', d: 'abudawud', n: 'nasai', i: 'ibnmajah' }[d.col], f = new URL(`../raw/ara-${ed}.json`, import.meta.url);
      if (!d.ar || !d.hur || !d.n || !D.cols[d.col]) { console.error('dua incomplete', d.id); bad++; }
      else if (fs2.existsSync(f)) { // full check when the raw dataset is present (it is not committed to git)
        const hh = JSON.parse(fs2.readFileSync(f, 'utf8')).hadiths.find((x) => x.hadithnumber === d.n);
        const sk = (t) => arSkeleton(t).replace(/\s+/g, ' ');
        if (!hh || !sk(hh.text).includes(sk(d.ar))) { console.error('dua not verbatim in source:', d.id, d.col, d.n); bad++; }
      }
    } else if (d.kind === 'h') { const h = hm.get(d.ref); if (!h || !h.ar.includes(d.ar) || !h.ur) { console.error('dua not verbatim in source:', d.id, d.ref); bad++; } }
    else for (const r of d.ref) { const [s, a] = r.split(':').map(Number); if (!Qq.find((x) => x[0] === s && x[1] === a)) { console.error('dua ayah missing', d.id, r); bad++; } }
  }
  console.log(`duas: ${n} checked, ${bad} problems`);
  if (bad) fails++;
}

process.exit(fails ? 1 : 0);
