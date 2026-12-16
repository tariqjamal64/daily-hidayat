// Extends public/data/duas.json with duas gathered from two reference lists (alim.org "Daily Duas", lifewithallah.com "Dhikr & Du'a").
// The websites are used ONLY AS A GUIDE to which duas people commonly recite. Their wording and translations are NOT copied:
// each dua is looked up in the hadith-api Arabic text of Bukhari, Muslim, Tirmidhi, Abu Dawud, Nasa'i and Ibn Majah (raw/ara-*.json) and
// the Arabic is cut verbatim from that source; the Urdu is that dataset's translation of the same hadith; grades are the ones recorded in the dataset.
// Qur'anic duas are located in quran.json and shown as ayahs. Probes with no confident match are dropped (printed in the report).
// usage: node scripts/build-duas.mjs && node scripts/build-duas-extra.mjs      (dua-probes.json = [{cat, k}] — unvowelled search keys)
import fs from 'fs';
const P = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(P(f), 'utf8'));
const probes = JSON.parse(fs.readFileSync(process.argv[2] || new URL('./dua-probes.json', import.meta.url), 'utf8')).map((p) => ({ cat: p.cat, ar: p.k || p.ar })); // probes are unvowelled search keys, not copied text
const duas = J('public/data/duas.json');
Object.assign(duas.cats, { food: ['Food & drink', 'کھانا پینا'], travel: ['Travel', 'سفر'], health: ['Health & healing', 'صحت و شفا'], family: ['Family & children', 'اہل و عیال'], knowledge: ['Knowledge', 'علم'], praise: ['Praise & salawat', 'حمد و صلوٰۃ'] });
duas.items = duas.items.filter((x) => !x.id.startsWith('x-') && !x.id.startsWith('qx-')); // idempotent

const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭـ࣓-ࣿ​-‏]/;
const NORM = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ی': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه', 'ک': 'ك', 'ے': 'ي', 'ہ': 'ه' };
function skel(str) { // consonant skeleton, single spaces; map[i] = index in original string of skeleton char i
  let t = '', map = [], lastSpace = true;
  for (let i = 0; i < str.length; i++) {
    const c = str[i]; if (MARK.test(c)) continue;
    if (/[ء-يٮ-ۿ]/.test(c)) { t += NORM[c] || c; map.push(i); lastSpace = false; }
    else if (/\s/.test(c) && !lastSpace) { t += ' '; map.push(i); lastSpace = true; }
  }
  if (t.endsWith(' ')) { t = t.slice(0, -1); map.pop(); }
  return { t, map };
}
const words = (t) => t.split(' ').filter(Boolean);

const BOOKS = [['bukhari', 'b', 'Sahih al-Bukhari', 'صحیح بخاری'], ['muslim', 'm', 'Sahih Muslim', 'صحیح مسلم'], ['tirmidhi', 't', 'Jami‘ at-Tirmidhi', 'جامع ترمذی'], ['abudawud', 'd', 'Sunan Abi Dawud', 'سنن ابی داود'], ['nasai', 'n', 'Sunan an-Nasa’i', 'سنن نسائی'], ['ibnmajah', 'i', 'Sunan Ibn Majah', 'سنن ابن ماجہ']];
const corpus = [];
for (const [ed, k, name, nameUr] of BOOKS) {
  const ar = J(`raw/ara-${ed}.json`).hadiths, ur = new Map(J(`raw/urd-${ed}.json`).hadiths.map((h) => [h.hadithnumber, h]));
  for (const h of ar) { const u = ur.get(h.hadithnumber); if (!u?.text || !h.text) continue; corpus.push({ k, name, nameUr, n: h.hadithnumber, ar: h.text, ur: u.text, grades: h.grades || u.grades || [], S: skel(h.text) }); }
}
console.log('corpus', corpus.length);
const Q = J('public/data/quran.json').a.map((a) => ({ a, S: skel(a[5]) }));

// locate probe inside text S; returns [startOrig, endOrig] or null
function locate(S, W) {
  const full = W.join(' ');
  let i = S.t.indexOf(full);
  if (i >= 0) return [i, i + full.length];
  if (W.length < 8) return null;
  const head = W.slice(0, 4).join(' '), tail = W.slice(-3).join(' ');
  for (let from = S.t.indexOf(head); from >= 0; from = S.t.indexOf(head, from + 1)) {
    const j = S.t.indexOf(tail, from + head.length);
    if (j >= 0 && j + tail.length - from <= full.length * 1.35 + 20) return [from, j + tail.length];
  }
  return null;
}
const clean = (s) => s.replace(/[‎‏"“”]/g, '').replace(/\s+/g, ' ').replace(/\s+([،.:؛])/g, '$1').trim();
const ORDER = { b: 0, m: 1, t: 2, d: 3, n: 4, i: 5 };
const have = duas.items.map((x) => (x.kind === 'h' ? skel(x.ar).t : x.kind === 'q' ? x.ref.join('|') : x.skel || ''));
const haveQ = new Set(duas.items.filter((x) => x.kind === 'q').flatMap((x) => x.ref));
const seenX = new Set(), cols = {};
let nx = 0, nq = 0; const report = { short: [], none: [], dup: 0 };
for (const { cat, ar } of probes) {
  const S = skel(ar), W = words(S.t);
  if (W.length < 4) { report.short.push(ar.slice(0, 40)); continue; }
  // 1) Qur'an
  let q = Q.find(({ S: s }) => locate(s, W));
  if (q) {
    const ref = `${q.a[0]}:${q.a[1]}`;
    if (haveQ.has(ref)) { report.dup++; continue; } haveQ.add(ref);
    duas.items.push({ id: 'qx-' + (++nq), kind: 'q', cat, en: '', ur: '', ref: [ref] }); continue;
  }
  // 2) hadith (Bukhari, Muslim first, then the Sunan; shortest narration first)
  const cands = corpus.map((c) => ({ c, loc: locate(c.S, W) })).filter((x) => x.loc).sort((a, b) => ORDER[a.c.k] - ORDER[b.c.k] || a.c.ar.length - b.c.ar.length);
  if (!cands.length) { report.none.push(ar.slice(0, 50)); continue; }
  const { c, loc } = cands[0];
  const text = clean(c.ar.slice(c.S.map[loc[0]], c.S.map[loc[1] - 1] + 1 + (c.ar.slice(c.S.map[loc[1] - 1] + 1).match(/^[ؐ-ًؚ-ٰٟۖ-ۭ]*/)[0].length)));
  const sk = skel(text).t;
  if (have.some((h) => h && (h.includes(sk) || sk.includes(h) && h.length > 12)) || seenX.has(sk)) { report.dup++; continue; }
  seenX.add(sk); have.push(sk);
  cols[c.k] = { name: c.name, ur: c.nameUr };
  duas.items.push({ id: 'x-' + (++nx), kind: 'x', cat, en: '', ur: '', ar: text, skel: sk, col: c.k, n: c.n, hur: clean(c.ur), grades: c.grades.map((g) => [g.name, g.grade]) });
}
duas.cols = { b: ['Sahih al-Bukhari', 'صحیح بخاری'], m: ['Sahih Muslim', 'صحیح مسلم'], ...Object.fromEntries(BOOKS.slice(2).map(([, k, n, u]) => [k, [n, u]])) };
fs.writeFileSync(P('public/data/duas.json'), JSON.stringify(duas));
console.log(`added ${nx} hadith duas and ${nq} Qur'anic duas; duplicates skipped ${report.dup}; too short ${report.short.length}; no confident match ${report.none.length}`);
console.log('NO MATCH:\n' + report.none.join('\n'));
const byBook = {}; duas.items.filter((x) => x.kind === 'x').forEach((x) => (byBook[x.col] = (byBook[x.col] || 0) + 1)); console.log(byBook);
