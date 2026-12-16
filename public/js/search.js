// Local search over the verified database (works offline).
import * as data from './data.js';
import { normAr } from './util.js';

const digits = (s) => s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776);
const en = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
let nk = null;
function prep() {
  if (nk) return nk;
  nk = {
    q: data.D.quran.a.map((a) => [normAr(a[6]), normAr(a[7])]),
    h: data.D.hadith.h.map((h) => normAr(h.ur)),
    s: data.D.quran.s.map((s) => [normAr(s[1]), normAr(s[2]), en(s[3]), en(s[4])]),
  };
  return nk;
}
const COLL = [['b', ['bukhari', 'بخاری', 'بخارى', 'bukhaari']], ['m', ['muslim', 'مسلم']]];

export function search(raw, scope = 'all', limit = 400) {
  const out = { surahs: [], ayahs: [], hadith: [], note: '' };
  const q0 = digits(raw.trim()); if (!q0) return out;
  prep();
  const n = normAr(q0), e = en(q0);
  const wantQ = scope === 'all' || scope === 'quran', wantH = scope === 'all' || scope === 'hadith';

  if (wantQ) {
    let m = q0.match(/^(\d{1,3})\s*[:/.\-–]\s*(\d{1,3})$/);
    if (m) { const a = data.ayahAt(+m[1], +m[2]); if (a) out.ayahs.push(a[2]); else out.note = `No ayah ${m[1]}:${m[2]}.`; }
    else if (/^\d{1,3}$/.test(q0) && +q0 >= 1 && +q0 <= 114) out.surahs.push(+q0);
    if (!out.ayahs.length) {
      nk.s.forEach((k, i) => { if (!out.surahs.includes(i + 1) && (k[0].includes(n) || k[1].includes(n) || (e.length >= 3 && (k[2].includes(e) || k[3].includes(e))))) out.surahs.push(i + 1); });
    }
  }
  if (wantH) {
    const m = q0.match(/^([a-zA-Zء-ي]+)\s*[:#.\s-]?\s*(\d{1,5}[a-z]?)$/);
    if (m) {
      const key = normAr(m[1]); const hit = COLL.find(([, names]) => names.some((nm) => normAr(nm) === key || nm === key.toLowerCase()));
      if (hit) { const id = `${hit[0]}:${m[2].toLowerCase()}`; if (data.hadithById(id)) out.hadith.push(id); else out.note = `Hadith ${m[2]} is not in the verified database of this app (it holds a verified subset).`; }
    }
    if (!out.hadith.length) {
      const hs = data.D.hadith.h, narrs = data.D.hadith.narrators, books = data.D.hadith.books;
      const nid = Object.entries(narrs).filter(([, v]) => (e.length >= 3 && en(v.en).includes(e)) || normAr(v.ur).includes(n) || normAr(v.ar).includes(n)).map(([id]) => id);
      const bk = new Set();
      for (const c of ['b', 'm']) for (const [num, v] of Object.entries(books[c])) if ((e.length >= 4 && en(v.en).includes(e)) || normAr(v.ur).includes(n)) bk.add(c + ':' + num);
      const collMatch = COLL.find(([, names]) => names.some((nm) => normAr(nm) === n || en(nm) === e))?.[0];
      const seen = new Set();
      const push = (h) => { if (!seen.has(h.id) && out.hadith.length < limit) { seen.add(h.id); out.hadith.push(h.id); } };
      hs.forEach((h) => { if (nid.includes(h.nar) || bk.has(h.c + ':' + h.b)) push(h); });
      hs.forEach((h, i) => { if (n.length >= 2 && nk.h[i].includes(n)) push(h); });
      if (collMatch) hs.forEach((h) => { if (h.c === collMatch) push(h); });
    }
  }
  if (wantQ && !out.ayahs.length && n.length >= 2 && !/^\d+$/.test(n)) {
    const tr = nk.q; const seen = new Set();
    for (let i = 0; i < tr.length && out.ayahs.length < limit; i++) if (tr[i][0].includes(n) || tr[i][1].includes(n)) { out.ayahs.push(i + 1); seen.add(i); }
    // also Arabic text (with or without diacritics)
    const q = data.D.quran.a;
    for (let i = 0; i < q.length && out.ayahs.length < limit; i++) if (!seen.has(i) && normAr(q[i][5]).includes(n)) out.ayahs.push(i + 1);
  }
  return out;
}
