import * as data from './data.js';
import * as db from './db.js';
import * as S from './settings.js';
import * as engine from './engine.js';
import * as audio from './audio.js';
import * as share from './share.js';
import * as notify from './notify.js';
import * as backup from './backup.js';
import { search } from './search.js';
import { esc, icon, gregorian, hijri, dateKey, addDays, dayNum, toast, url } from './util.js';
import { settings, TRANSLATIONS, RECITERS } from './settings.js';

const AR_DIGITS = (n) => String(n);
const btn = (act, ic, label, extra = '', cls = '') => `<button class="btn ${cls}" type="button" data-act="${act}" ${extra} aria-label="${esc(label)}">${icon[ic]}<span>${label}</span></button>`;

export let bookmarkSet = new Set();
export async function loadBookmarks() { bookmarkSet = new Set((await db.all('bookmarks')).map(([k]) => k)); }
const bmKey = (kind, ref) => (kind === 'q' ? `q:${ref[0]}:${ref[1]}` : `h:${ref.id}`);

/* ----------------------------------------------------------------- cards */
export function ayahCard(a, { label = 'Quranic Ayah', labelUr = 'آیتِ قرآنی', compact = false } = {}) {
  const s = data.surah(a[0]), t = TRANSLATIONS[settings.translation];
  const key = bmKey('q', a), saved = bookmarkSet.has(key), id = 'q' + a[2];
  return `<article class="card ayah" data-id="${id}" data-kind="q" data-ref="${a[0]}:${a[1]}" aria-label="${esc(label)}">
    <header class="card-head">
      <span class="badge">${esc(label)}<span class="ur-sm" lang="ur" dir="rtl">${labelUr}</span></span>
      <h2 class="ref"><span class="ur-sm" lang="ur" dir="rtl">سورۃ ${esc(s[2])} · <span lang="ar">${esc(s[1])}</span></span>
        <span class="ltr">Surah ${esc(s[3])} · ${a[0]}:${a[1]}</span></h2>
    </header>
    <p class="ar quran" lang="ar" dir="rtl">${esc(a[5])}<span class="end" aria-hidden="true"> ﴿${toArabicIndic(a[1])}﴾</span></p>
    <div class="sep" aria-hidden="true"></div>
    <p class="ur" lang="ur" dir="rtl">${esc(a[t.col])}</p>
    <p class="trans" lang="ur" dir="rtl">ترجمہ: ${esc(t.name)} — ${esc(t.author)}</p>
    <div class="meta"><span>سورۃ نمبر / Surah <b class="num">${a[0]}</b></span><span>آیت / Ayah <b class="num">${a[1]}</b></span><span>Reference <b class="num ltr">${esc(s[3])}, ${a[0]}:${a[1]}</b></span><span>Juz ${a[3]} · ${s[5] === 'M' ? 'Makki' : 'Madani'}</span></div>
    <div class="actions" role="group" aria-label="Ayah actions">
      <button class="btn primary" type="button" data-act="play" data-audio="${id}" aria-label="Play recitation">${icon.play}<span data-lbl>Play · سنیں</span></button>
      ${btn('replay', 'replay', 'Replay', `data-audio="${id}"`)}
      ${btn('bookmark', 'bookmark', saved ? 'Saved' : 'Save', `aria-pressed="${saved}"`)}
      ${btn('share', 'share', 'Share')}
      ${btn('image', 'image', 'Image')}
      ${btn('copy', 'copy', 'Copy')}
      <div class="progress" data-progress="${id}" hidden><i></i></div>
      <div class="audio-note" lang="en">Recitation: ${esc((RECITERS.find((r) => r[0] === settings.reciter) || RECITERS[0])[1])}</div>
    </div>
  </article>`;
}
const toArabicIndic = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

export function hadithCard(h, { label = 'Sahih Hadith', labelUr = 'صحیح حدیث' } = {}) {
  const { col, book, nar } = data.hadithInfo(h), key = bmKey('h', h), saved = bookmarkSet.has(key), id = 'h' + h.id;
  return `<article class="card hadith" data-id="${id}" data-kind="h" data-ref="${esc(h.id)}" aria-label="${esc(label)}">
    <header class="card-head">
      <span class="badge">${esc(label)}<span class="ur-sm" lang="ur" dir="rtl">${labelUr}</span></span>
      <h2 class="ref"><span class="ur-sm" lang="ur" dir="rtl">${esc(col.ur)} · حدیث نمبر ${esc(h.n)}</span><span class="ltr">${esc(col.name)} · Hadith ${esc(h.n)}</span></h2>
      <span class="auth" title="Authenticity">✓ <span lang="ur" dir="rtl">صحیح</span> · Sahih</span>
    </header>
    <p class="ar" lang="ar" dir="rtl">${esc(h.ar)}</p>
    <div class="sep" aria-hidden="true"></div>
    <p class="ur" lang="ur" dir="rtl">${esc(h.ur)}</p>
    <dl class="facts">
      <dt>Narrator · راوی</dt><dd><span class="ur-sm" lang="ur" dir="rtl">${esc(nar.ur)} ${esc(nar.rz)}</span> <span class="ltr">(${esc(nar.en)})</span></dd>
      <dt>Collection · کتاب</dt><dd><span class="ur-sm" lang="ur" dir="rtl">${esc(col.ur)}</span> <span class="ltr">— ${esc(col.name)}</span></dd>
      <dt>Number · نمبر</dt><dd class="num">${esc(h.n)} <small class="ltr">(Book ${h.b}, in-book hadith ${h.bh})</small></dd>
      <dt>Chapter · باب</dt><dd><span class="ur-sm" lang="ur" dir="rtl">${esc(book.ur)}</span> <span class="ltr">— ${esc(book.en)}</span></dd>
      <dt>Grade · درجہ</dt><dd><b>Sahih</b> <small>— collection grading</small></dd>
    </dl>
    <details class="src"><summary>Authenticity &amp; source · ماخذ</summary>
      <p><b>Why “Sahih”:</b> this narration is in <i>${esc(col.name)}</i> (${esc(col.author)}). The scholars of the Ummah accepted the contents of the two Sahihs as authentic; this is a <u>collection-level</u> grading. The app stores no separate per-hadith grading by any later scholar, so none is shown.</p>
      <p><b>Verification:</b> the narrator shown was matched independently in the Arabic isnad <i>and</i> in the Urdu translation; entries where the two disagree, or the text only refers to “the same chain”, are not included.</p>
      <p><b>Text sources:</b> Arabic &amp; Urdu from the <i>hadith-api</i> dataset (fawazahmed0, Unlicense), numbering as in that dataset. See “Sources &amp; licences”.</p>
    </details>
    <div class="actions" role="group" aria-label="Hadith actions">
      ${btn('bookmark', 'bookmark', saved ? 'Saved' : 'Save', `aria-pressed="${saved}"`)}
      ${btn('share', 'share', 'Share')}
      ${btn('image', 'image', 'Image')}
      ${btn('copy', 'copy', 'Copy')}
      ${audio.canSpeakUrdu() ? `<button class="btn" type="button" data-act="speak" aria-label="Listen to the Urdu translation (device voice)">${icon.speak}<span>Listen · سنیں</span></button><div class="audio-note">Device text-to-speech of the Urdu translation — not a recitation.</div>` : ''}
    </div>
  </article>`;
}

function reflectionCard(a, h, key) {
  const R = data.D.reflections, th = data.hadithInfo(h).themeKey, v = dayNum(key);
  const hs = R.hadith[th] || R.hadith.general, hText = hs[((v % hs.length) + hs.length) % hs.length], qText = R.quran[v % R.quran.length];
  return `<section class="card reflect" aria-label="Daily reflection">
    <header class="card-head"><span class="tag">Editorial reflection · ادارتی غور و فکر</span><h3>آج کے لیے ایک عملی سوچ</h3></header>
    <p class="ur" lang="ur" dir="rtl">${esc(qText)}</p>
    <p class="ur" lang="ur" dir="rtl">${esc(hText)}</p>
    <p class="disclaimer" lang="ur" dir="rtl">یہ تحریر اس ایپ کی طرف سے ایک مختصر عملی یاد دہانی ہے۔ یہ <b>قرآن یا حدیث کا حصہ نہیں</b> اور نہ ہی اسے رسول اللہ ﷺ یا قرآن کی طرف منسوب کیا جاتا ہے۔<br>
      <span class="ltr" dir="ltr">Editorial prompt written for this app. It is not Quran or Hadith text and is not attributed to the Prophet ﷺ or the Qur’an.</span></p>
  </section>`;
}

/* ------------------------------------------------------------------ pages */
export async function home(key) {
  const today = dateKey();
  const last = await engine.ensureSchedule(today);
  const canGo = (k) => dayNum(k) >= dayNum('2020-01-01') && dayNum(k) <= dayNum(last);
  if (!canGo(key)) return { redirect: true }; // upcoming content is only available once it has been scheduled
  const sel = await engine.forDate(key);
  const a = data.ayahByGlobal(sel.q), h = data.hadithById(sel.h);
  const rel = dayNum(key) - dayNum(today);
  const chip = rel === 0 ? 'Today · آج' : rel < 0 ? `${-rel} day${rel === -1 ? '' : 's'} ago` : `Scheduled · in ${rel} day${rel === 1 ? '' : 's'}`;
  return {
    head: { key },
    html: `<div class="daybar"><span class="chip">${chip}</span><span class="ltr">${esc(key)}</span></div>
      <div class="grid two">
        ${ayahCard(a, { label: rel === 0 ? "Today’s Ayah" : 'Ayah of the day', labelUr: 'آج کی آیت' })}
        ${hadithCard(h, { label: rel === 0 ? "Today’s Sahih Hadith" : 'Sahih Hadith of the day', labelUr: 'آج کی حدیث' })}
        ${settings.showReflection ? `<div class="span">${reflectionCard(a, h, key)}</div>` : ''}
      </div>`,
    nav: { prev: canGo(addDays(key, -1)) ? addDays(key, -1) : null, next: canGo(addDays(key, 1)) ? addDays(key, 1) : null, isToday: rel === 0 },
  };
}

export function item(kind, ref) {
  let html = '';
  if (kind === 'q') { const [s, n] = ref.split(':').map(Number); const a = data.ayahAt(s, n); html = a ? ayahCard(a, { label: 'Quranic Ayah', labelUr: 'آیتِ قرآنی' }) : ''; }
  else { const h = data.hadithById(ref); html = h ? hadithCard(h, { label: 'Sahih Hadith', labelUr: 'صحیح حدیث' }) : ''; }
  return html || `<div class="empty">This item was not found in the verified database.</div>`;
}

const summary = (kind, ref) => {
  if (kind === 'q') {
    const a = ref, s = data.surah(a[0]), t = TRANSLATIONS[settings.translation];
    return `<a class="item" href="#/item/q/${a[0]}:${a[1]}"><div class="t">Surah ${esc(s[3])} · ${a[0]}:${a[1]} <span class="ur-sm" lang="ur">— ${esc(s[2])}</span></div><p class="ar quran" lang="ar" dir="rtl">${esc(a[5])}</p><p class="ur" lang="ur" dir="rtl">${esc(a[t.col])}</p></a>`;
  }
  const h = ref, { col, nar } = data.hadithInfo(h);
  return `<a class="item" href="#/item/h/${esc(h.id)}"><div class="t">${esc(col.name)} · ${esc(h.n)} · ${esc(nar.en)} <span class="ur-sm" lang="ur">— ${esc(col.ur)}</span></div><p class="ar" lang="ar" dir="rtl">${esc(h.ar)}</p><p class="ur" lang="ur" dir="rtl">${esc(h.ur)}</p></a>`;
};

export async function bookmarks(tab = 'q') {
  const all = (await db.all('bookmarks')).sort((x, y) => (y[1].at || 0) - (x[1].at || 0)).map(([k]) => k);
  const qs = all.filter((k) => k.startsWith('q:')).map((k) => data.ayahAt(...k.split(':').slice(1).map(Number))).filter(Boolean);
  const hs = all.filter((k) => k.startsWith('h:')).map((k) => data.hadithById(k.slice(2))).filter(Boolean);
  const list = tab === 'q' ? qs.map((a) => summary('q', a)) : hs.map((h) => summary('h', h));
  return `<h2 class="page">Bookmarks <span class="ur-sm" lang="ur" dir="rtl">· محفوظ شدہ</span></h2>
    <div class="tabs" role="group" aria-label="Bookmark type">
      <button type="button" data-act="bm-tab" data-tab="q" aria-pressed="${tab === 'q'}">Ayahs · آیات (${qs.length})</button>
      <button type="button" data-act="bm-tab" data-tab="h" aria-pressed="${tab === 'h'}">Hadith · احادیث (${hs.length})</button></div>
    ${list.length ? `<div class="list">${list.join('')}</div>` : `<div class="empty"><p>No saved ${tab === 'q' ? 'ayahs' : 'hadith'} yet.</p><p class="ur-sm" lang="ur" dir="rtl">ابھی کچھ محفوظ نہیں کیا گیا۔ کارڈ پر <b>Save</b> دبائیں۔</p></div>`}`;
}

export function searchPage(q = '', scope = 'all', page = 1) {
  const res = q ? search(q, scope) : null; const PER = 20 * page;
  const blocks = [];
  if (res) {
    res.surahs.slice(0, 20).forEach((n) => { const s = data.surah(n); blocks.push(`<a class="item" href="#/surah/${n}"><div class="t">Surah ${esc(s[3])} · ${n} <span class="ur-sm" lang="ur">— ${esc(s[2])}</span></div><p class="ar quran" lang="ar" dir="rtl" style="-webkit-line-clamp:1">سُورَةُ ${esc(s[1])}</p><p class="hint" style="margin:0">${s[6]} ayahs · ${s[5] === 'M' ? 'Makki' : 'Madani'} — tap to read the surah</p></a>`); });
    res.ayahs.slice(0, PER).forEach((g) => blocks.push(summary('q', data.ayahByGlobal(g))));
    res.hadith.slice(0, PER).forEach((id) => blocks.push(summary('h', data.hadithById(id))));
  }
  const total = res ? res.ayahs.length + res.hadith.length + res.surahs.length : 0;
  const more = res && (res.ayahs.length > PER || res.hadith.length > PER);
  return `<h2 class="page">Search <span class="ur-sm" lang="ur" dir="rtl">· تلاش</span></h2>
    <form class="searchbar" data-form="search" role="search"><input type="search" name="q" value="${esc(q)}" placeholder="Surah, 2:255, Urdu keyword, Bukhari 1, narrator…" aria-label="Search" autocomplete="off" enterkeyhint="search" dir="auto"><button class="btn primary" type="submit">${icon.search}<span>Search</span></button></form>
    <div class="tabs" role="group" aria-label="Search scope">${[['all', 'All · سب'], ['quran', 'Quran · قرآن'], ['hadith', 'Hadith · حدیث']].map(([v, l]) => `<button type="button" data-act="scope" data-scope="${v}" aria-pressed="${scope === v}">${l}</button>`).join('')}</div>
    <p class="hint">Search by surah name or number, <span class="ltr">2:255</span>, Urdu keywords, collection + number (<span class="ltr">Muslim 2078a</span>), narrator or chapter. The hadith database holds <b>${data.D.hadith.h.length.toLocaleString()}</b> verified narrations (a subset of the two Sahihs — see Sources).</p>
    ${res ? `<p class="hint"><b>${total.toLocaleString()}</b> result${total === 1 ? '' : 's'}${res.note ? ' — ' + esc(res.note) : ''}</p>` : ''}
    ${blocks.length ? `<div class="list">${blocks.join('')}</div>` : q ? '<div class="empty"><p>No matches.</p><p class="ur-sm" lang="ur" dir="rtl">کوئی نتیجہ نہیں ملا۔</p></div>' : ''}
    ${more ? `<p style="text-align:center"><button class="btn" type="button" data-act="more">Show more</button></p>` : ''}`;
}

export function surahPage(n, page = 1) {
  const s = data.surah(n); if (!s) return '<div class="empty">Surah not found.</div>';
  const t = TRANSLATIONS[settings.translation]; const per = 15 * page;
  const rows = data.D.quran.a.filter((a) => a[0] === n).slice(0, per);
  return `<h2 class="page">Surah ${esc(s[3])} <span class="ur-sm" lang="ur" dir="rtl">· سورۃ ${esc(s[2])}</span></h2>
    <p class="hint">${s[0]} · ${s[6]} ayahs · ${s[5] === 'M' ? 'Makki' : 'Madani'} · Translation: ${esc(t.en)}</p>
    <div class="list">${rows.map((a) => summary('q', a)).join('')}</div>
    ${rows.length < s[6] ? `<p style="text-align:center"><button class="btn" type="button" data-act="more">Show more</button></p>` : ''}`;
}

/* --------------------------------------------------------------- settings */
/* ----------------------------------------------------------------- masnoon duas */
export const duaShareText = (id) => { const d = data.D.duas?.items.find((x) => x.id === id); if (d?.kind === 'x') { const c = data.D.duas.cols[d.col]; return `${d.ar}\n\n${d.hur}\n\n— ${c[0]} · ${d.n}\n${c[1]} · ${d.n}\n\n📖 Daily Hidayat`; } if (!d || d.kind !== 'h') return ''; const h = data.hadithById(d.ref); return `${d.ar}\n\n${h.ur}\n\n— ${data.COLLECTIONS[h.c].name} · ${h.n}\n${data.COLLECTIONS[h.c].ur} · حدیث ${h.n}\n\n📖 Daily Hidayat`; };
function duaCard(d) {
  const th = TRANSLATIONS[settings.translation];
  const cat = data.D.duas.cats[d.cat];
  const head = d.en ? `<div class="dua-head"><b lang="ur" dir="rtl">${esc(d.ur)}</b><span class="ltr">${esc(d.en)}</span></div>` : `<div class="dua-head"><b lang="ur" dir="rtl">${esc(cat[1])}</b><span class="ltr">${esc(cat[0])}</span></div>`;
  if (d.kind === 'x') {
    const c = data.D.duas.cols[d.col], g = d.grades || [], weak = g.some(([, v]) => /da.?[iy]f|weak|mawdu|munkar/i.test(v));
    const grade = d.col === 'b' || d.col === 'm'
      ? `<b>Sahih</b> <small>— collection grading (${esc(c[0])})</small>`
      : g.length ? g.map(([n, v]) => `<span class="gr">${esc(v)} <small>— ${esc(n)}</small></span>`).join('<br>') : '<small>No grading is recorded in the dataset for this narration.</small>';
    return `<article class="card dua-card" data-dua="${esc(d.id)}">
    <header class="card-head"><span class="badge">Dua<span class="ur-sm" lang="ur" dir="rtl">دعا</span></span>${head}</header>
    <p class="ar" lang="ar" dir="rtl">${esc(d.ar)}</p>
    <details class="src"><summary>Urdu translation · اردو ترجمہ</summary>
      <p class="ur" lang="ur" dir="rtl">${esc(d.hur)}</p>
      <p class="trans" lang="ur" dir="rtl">یہ پوری حدیث کا ترجمہ ہے جس میں یہ دعا آئی ہے۔ ماخذ: hadith-api ڈیٹا سیٹ۔</p>
    </details>
    <dl class="facts"><dt>Source · ماخذ</dt><dd><span class="ur-sm" lang="ur" dir="rtl">${esc(c[1])} · حدیث ${esc(d.n)}</span> <span class="ltr">— ${esc(c[0])} ${esc(d.n)}</span></dd>
    <dt>Grade · درجہ</dt><dd>${grade}${weak ? '<br><span class="warn">⚠ At least one scholar listed here grades this narration weak — see the grades above and judge for yourself.</span>' : ''}</dd></dl>
    <div class="actions" role="group" aria-label="Dua actions">
      <button class="btn" type="button" data-act="dua-share" data-dua="${esc(d.id)}">${icon.share}<span>Share</span></button>
      <button class="btn" type="button" data-act="dua-copy" data-dua="${esc(d.id)}">${icon.copy}<span>Copy</span></button>
    </div></article>`;
  }
  if (d.kind === 'q') return `<section class="dua">${head}<div class="grid">${d.ref.map((r) => { const [s, n] = r.split(':').map(Number); const a = data.ayahAt(s, n); return a ? ayahCard(a, { label: 'Qur’anic Dua', labelUr: 'قرآنی دعا' }) : ''; }).join('')}</div></section>`;
  const h = data.hadithById(d.ref); if (!h) return '';
  const col = data.COLLECTIONS[h.c];
  return `<article class="card dua-card" data-dua="${esc(d.id)}">
    <header class="card-head"><span class="badge">Masnoon Dua<span class="ur-sm" lang="ur" dir="rtl">مسنون دعا</span></span>${head}</header>
    <p class="ar" lang="ar" dir="rtl">${esc(d.ar)}</p>
    <details class="src"><summary>Urdu translation · اردو ترجمہ</summary>
      <p class="ur" lang="ur" dir="rtl">${esc(h.ur)}</p>
      <p class="trans" lang="ur" dir="rtl">یہ پوری حدیث کا ترجمہ ہے جس میں یہ دعا آئی ہے۔ اس ترجمے کا ماخذ: hadith-api ڈیٹا سیٹ۔</p>
    </details>
    <dl class="facts"><dt>Source · ماخذ</dt><dd><span class="ur-sm" lang="ur" dir="rtl">${esc(col.ur)} · حدیث ${esc(h.n)}</span> <span class="ltr">— ${esc(col.name)} ${esc(h.n)}</span></dd>
    <dt>Grade · درجہ</dt><dd><b>Sahih</b> <small>— collection grading</small></dd></dl>
    <div class="actions" role="group" aria-label="Dua actions">
      <a class="btn" href="#/item/h/${esc(h.id)}">${icon.next}<span>Full hadith · پوری حدیث</span></a>
      <button class="btn" type="button" data-act="dua-share" data-dua="${esc(d.id)}">${icon.share}<span>Share</span></button>
      <button class="btn" type="button" data-act="dua-copy" data-dua="${esc(d.id)}">${icon.copy}<span>Copy</span></button>
    </div></article>`;
}
export function duasPage(cat = 'all') {
  const D = data.D.duas;
  if (!D) return `<div class="empty">The duas file has not been downloaded to this device yet. Connect to the internet once and reload.</div>`;
  const items = D.items.filter((d) => cat === 'all' || d.cat === cat);
  const chips = [['all', ['All', 'سب']], ...Object.entries(D.cats)].map(([k, [en, ur]]) => `<a class="tab" href="#/duas?cat=${k}" ${k === cat ? 'aria-current="true"' : ''}>${esc(en)} <span lang="ur">${esc(ur)}</span></a>`).join('');
  return `<div class="daybar"><span class="chip">Masnoon Duas · مسنون دعائیں</span></div>
    <nav class="tabs" aria-label="Dua categories">${chips}</nav>
    <p class="note" lang="en">Every Arabic dua below is cut directly from the text of its source narration — Bukhari, Muslim, Tirmidhi, Abu Dawud, Nasa’i or Ibn Majah — or is an ayah of the Qur’an. The Urdu is the translation of that same narration, not a paraphrase. Bukhari and Muslim carry the collection-level “Sahih” grading; for the other books the grades shown are those recorded in the dataset, by the scholar named, and are not the app’s own. Occasion headings are editorial labels. The lists at alim.org and lifewithallah.com were used only as a guide to which duas to look up; their wording is not copied. This is a selection, not a complete collection.</p>
    <div class="duas">${items.map(duaCard).join('') || '<div class="empty">No duas in this category.</div>'}</div>`;
}

export async function settingsPage(installable) {
  const customFont = (await db.get('kv', 'customFont'))?.name || null;
  const s = settings, tr = Object.entries(TRANSLATIONS);
  const notifState = notify.permission();
  const pcfg = await notify.pushConfig();
  const row = (lbl, hint, ctl) => `<div class="row"><div class="lbl">${lbl}${hint ? `<small>${hint}</small>` : ''}</div>${ctl}</div>`;
  const opt = (v, cur, l) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`;
  const a = data.ayahAt(2, 255), h = data.D.hadith.h[0], t = TRANSLATIONS[s.translation];
  return `<h2 class="page">Settings <span class="ur-sm" lang="ur" dir="rtl">· ترتیبات</span></h2>
  <div class="panel"><h3>Translation &amp; display</h3>
    ${row('Urdu translation <span class="ur-sm" lang="ur" dir="rtl">· اردو ترجمہ</span>', 'Applies to every ayah. Each translation is shown exactly as published.', `<select data-set="translation" aria-label="Urdu translation">${tr.map(([k, v]) => opt(k, s.translation, `${v.en} — ${v.name}`)).join('')}</select>`)}
    ${row('Arabic style <span class="ur-sm" lang="ur" dir="rtl">· عربی رسم الخط</span>', 'Madani = Amiri Quran. Indo-Pak (South-Asian mushaf style) uses a font you load below or one installed on this device.', `<select data-set="arabicStyle" aria-label="Arabic style">${opt('madani', s.arabicStyle, 'Madani (Amiri Quran)')}${opt('scheherazade', s.arabicStyle, 'Scheherazade New')}${opt('indopak', s.arabicStyle, 'Indo-Pak (your font)')}</select>`)}
    <div class="row"><div class="lbl">Indo-Pak font file<small>${customFont ? 'Loaded: <b>' + esc(customFont) + '</b>' : 'Install or download an Indo-Pak Quran font (e.g. “Al Qalam Quran Majeed”, “PDMS Saleem QuranFont”, “Noorehuda”) — check its licence — then choose the .ttf / .otf / .woff2 file here. It is stored only on this device.'}</small></div><span><label class="btn">${customFont ? 'Replace' : 'Choose font'}<input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" data-act="font-upload" hidden></label>${customFont ? ' <button class="btn danger" type="button" data-act="font-clear">Remove</button>' : ''}</span></div>
    ${row('Arabic font size', `<span class="num">${s.arabicSize}</span> px`, `<input type="range" min="26" max="60" step="2" value="${s.arabicSize}" data-set="arabicSize" aria-label="Arabic font size">`)}
    ${row('Urdu font size', `<span class="num">${s.urduSize}</span> px`, `<input type="range" min="16" max="36" step="1" value="${s.urduSize}" data-set="urduSize" aria-label="Urdu font size">`)}
    <div class="preview" aria-hidden="true"><p class="ar quran" lang="ar" dir="rtl" style="line-height:2">${esc(a[5].split(' ').slice(0, 6).join(' '))}</p><p class="ur" lang="ur" dir="rtl" style="text-align:center;line-height:2.2">${esc(a[t.col].split(' ').slice(0, 12).join(' '))}…</p></div>
    ${row('Theme', '', `<div class="seg" role="group" aria-label="Theme">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button type="button" data-set-val="theme:${v}" aria-pressed="${s.theme === v}">${l}</button>`).join('')}</div>`)}
    ${row('Daily reflection', 'Show the short editorial reflection under the cards.', `<label class="switch"><input type="checkbox" data-set="showReflection" ${s.showReflection ? 'checked' : ''} aria-label="Show daily reflection"><i></i></label>`)}
    ${row('Hijri date adjustment', 'Moon-sighting can differ by a day. Adjust the Hijri date shown in the header.', `<select data-set="hijriOffset" aria-label="Hijri adjustment">${[-2, -1, 0, 1, 2].map((v) => opt(v, s.hijriOffset, v > 0 ? '+' + v : String(v))).join('')}</select>`)}
  </div>
  <div class="panel"><h3>Audio recitation</h3>
    ${row('Reciter <span class="ur-sm" lang="ur" dir="rtl">· قاری</span>', 'Ayah-by-ayah recitation (AlQuran.cloud audio CDN).', `<select data-set="reciter" aria-label="Reciter">${RECITERS.map((r) => opt(r[0], s.reciter, r[1])).join('')}</select>`)}
    ${row('Save played recitations for offline', 'Keeps the audio you listen to on this device.', `<label class="switch"><input type="checkbox" data-set="cacheAudio" ${s.cacheAudio ? 'checked' : ''} aria-label="Cache audio"><i></i></label>`)}
  </div>
  <div class="panel"><h3>Daily content selection</h3>
    ${row('Ayah selection', 'Shuffle never repeats an ayah until the whole pool has been shown.', `<select data-set="quranMode" aria-label="Ayah selection">${opt('shuffle', s.quranMode, 'Shuffle (no repeats)')}${opt('sequential', s.quranMode, 'Sequential reading')}${opt('random', s.quranMode, 'Random')}</select>`)}
    ${s.quranMode === 'sequential' ? row('Start from surah', 'Sequential mode continues ayah by ayah from here.', `<select data-set="quranSeqSurah" aria-label="Start surah">${data.D.quran.s.map((x) => opt(x[0], s.quranSeqSurah, `${x[0]}. ${x[3]} — ${x[2]}`)).join('')}</select>`) : ''}
    ${row('Ayah length', 'Whole ayahs are always shown — never truncated. “Balanced” skips the very short (e.g. Muqatta’at) and the longest ayahs.', `<select data-set="quranLength" aria-label="Ayah length">${opt('balanced', s.quranLength, 'Balanced (5–60 words)')}${opt('short', s.quranLength, 'Short (up to 25 words)')}${opt('any', s.quranLength, 'Any (every ayah)')}</select>`)}
    ${row('Hadith selection', '', `<select data-set="hadithMode" aria-label="Hadith selection">${opt('shuffle', s.hadithMode, 'Shuffle (no repeats)')}${opt('sequential', s.hadithMode, 'Sequential')}${opt('random', s.hadithMode, 'Random')}</select>`)}
    ${row('Hadith collection', '', `<select data-set="hadithCollection" aria-label="Hadith collection">${opt('both', s.hadithCollection, 'Bukhari & Muslim')}${opt('bukhari', s.hadithCollection, 'Sahih al-Bukhari only')}${opt('muslim', s.hadithCollection, 'Sahih Muslim only')}</select>`)}
    <div class="row"><div class="lbl">Apply to today as well<small>Today’s ayah and hadith stay fixed after they are first shown. Preferences take effect from tomorrow unless you press this.</small></div><button class="btn" type="button" data-act="repick">Re-pick today</button></div>
  </div>
  <div class="panel"><h3>Daily reminder · روزانہ یاد دہانی</h3>
    ${row('Daily notification', notifState === 'denied' ? '<b>Blocked</b> in the browser settings for this site.' : notifState === 'unsupported' ? 'Not supported in this browser (on iPhone/iPad, first add the app to the Home Screen).' : 'Says that today’s verse and Sahih hadith are available.', `<label class="switch"><input type="checkbox" data-act="notify-toggle" ${s.notify ? 'checked' : ''} ${notifState === 'unsupported' || notifState === 'denied' ? 'disabled' : ''} aria-label="Daily notification"><i></i></label>`)}
    ${row('Time', 'Default 06:30.', `<input type="time" value="${esc(s.notifyTime)}" data-set="notifyTime" aria-label="Notification time">`)}
    <div class="row"><div class="lbl">Test<small>Shows a notification right now.</small></div><button class="btn" type="button" data-act="notify-test">Send test</button></div>
    ${pcfg ? `<div class="row"><div class="lbl">Reliable push<small>Uses your push server so the reminder arrives on time even when the app is closed.</small></div><button class="btn" type="button" data-act="push-on">Enable</button></div>` : ''}
    <p class="hint">A browser can only guarantee an exact-time reminder with a push server. Without one the reminder fires while the app is open, and — on installed Chrome/Edge — whenever the browser lets the app wake up in the background. See the README (“Notifications”).</p>
  </div>
  <div class="panel"><h3>Backup &amp; data</h3>
    <div class="row"><div class="lbl">Export backup<small>Bookmarks, settings and day history as a JSON file.</small></div><button class="btn" type="button" data-act="export">${icon.download}<span>Export</span></button></div>
    <div class="row"><div class="lbl">Restore backup<small>Merges a backup file into this device.</small></div><label class="btn">Choose file<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>
    <div class="row"><div class="lbl">Content database<small>Verified Quran &amp; Hadith data (JSON). Version ${esc(data.D.meta.version)} · ${data.D.meta.counts.ayahs.toLocaleString()} ayahs · ${data.D.meta.counts.hadith.toLocaleString()} hadith.</small></div>
      <span><a class="btn" href="${url('data/quran.json')}" download>quran.json</a> <a class="btn" href="${url('data/hadith.json')}" download>hadith.json</a></span></div>
    <div class="row"><div class="lbl">Check for content updates<small>Also runs automatically when you are back online.</small></div><button class="btn" type="button" data-act="sync">Check now</button></div>
  </div>
  <div class="panel"><h3>App</h3>
    ${installable ? `<div class="row"><div class="lbl">Install Daily Hidayat<small>Adds it to your Start menu / Home Screen and lets it run offline in its own window.</small></div><button class="btn primary" type="button" data-act="install">Install</button></div>` : ''}
    <div class="row"><div class="lbl"><a href="#/install">Install help</a> · <a href="#/about">Sources &amp; licences</a><small>Windows, Android and iPhone instructions; data sources, verification and copyright.</small></div></div>
  </div>`;
}

export function aboutPage() {
  const m = data.D.meta, c = m.counts;
  return `<h2 class="page">Sources &amp; licences <span class="ur-sm" lang="ur" dir="rtl">· ماخذ و اجازت</span></h2>
  <div class="panel prose">
    <h3>Quran</h3>
    <p><b>Arabic (Uthmani):</b> Tanzil Quran text (Uthmani), via the <a href="https://alquran.cloud/api" target="_blank" rel="noopener">AlQuran.cloud API</a>. ${c.ayahs.toLocaleString()} ayahs in ${c.surahs} surahs; counts, numbering and letter-skeleton were cross-checked against a second independent package (<i>quran-json</i>). Two ayahs (12:39, 12:41) contained a one-letter encoding glitch in the API text and were corrected to the Madinah mushaf reading; nothing else was modified. The “Bismillah” prefix that the API adds to ayah 1 of each surah was removed (it is not part of those ayahs).</p>
    <p><b>Urdu translations:</b> <i>Kanz-ul-Iman</i> by Imam Ahmed Raza Khan, and <i>Fateh Muhammad Jalandhari</i> — from the Tanzil translation collection (ur.kanzuliman, ur.jalandhry) via AlQuran.cloud. They are shown unchanged. Redistribution terms are set by Tanzil and the translations’ publishers (tanzil.net/trans) — please check them and keep this notice before sharing the app publicly.</p>
    <p><b>Recitation audio:</b> streamed from the AlQuran.cloud / Islamic Network audio CDN; each reciter’s recordings remain the property of their owners. No audio is bundled.</p>
    <h3>Hadith</h3>
    <p><b>Sahih al-Bukhari</b> and <b>Sahih Muslim</b> — Arabic text and Urdu translation from the open <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener">hadith-api</a> dataset (Unlicense / public domain wrapper over openly published texts). The dataset does not name the Urdu translators, so this app does not attribute them to anyone.</p>
    <p><b>What “Sahih” means here:</b> all narrations in the two Sahihs are accepted by the scholars of the Ummah as authentic. The label shown is therefore the <u>collection’s</u> grading. No independent per-hadith grading is stored or displayed.</p>
    <p><b>What is included:</b> ${c.hadith.toLocaleString()} narrations (${c.bukhari.toLocaleString()} Bukhari, ${c.muslim.toLocaleString()} Muslim). A narration is included only if (a) Arabic and Urdu are both present, (b) the Companion narrator is found in the Arabic isnad <i>and</i> independently in the Urdu text and both agree, (c) it is a complete narration (not just “same chain as before”), and (d) its length suits daily reading. Thousands of other authentic narrations are intentionally left out, not rejected. If something cannot be verified it is not shown.</p>
    <p><b>Numbering:</b> Bukhari numbers follow the Fath al-Bari / Muhammad Fu’ad Abd al-Baqi sequence; Muslim numbers follow the Abd al-Baqi sequence (letters such as <span class="ltr">2078a</span> mark sub-narrations); “Book/in-book hadith” is the dataset’s own reference.</p>
    <h3>Fonts</h3><p>Amiri Quran, Noto Naskh Arabic, Noto Nastaliq Urdu — SIL Open Font License 1.1 (bundled; works offline).</p>
    <h3>Reflection</h3><p>The “Daily reflection” is editorial text written for this app. It is clearly labelled and is never Quran or Hadith.</p>
    <h3>Content version</h3>
    <table><tr><td>Database version</td><td>${esc(m.version)}</td></tr><tr><td>Generated</td><td>${esc(m.generated)}</td></tr>
    ${Object.entries(m.sha256).map(([f, h]) => `<tr><td>${esc(f)} SHA-256</td><td style="word-break:break-all">${h}</td></tr>`).join('')}</table>
  </div>`;
}

export function installPage() {
  return `<h2 class="page">Install help <span class="ur-sm" lang="ur" dir="rtl">· انسٹال کرنے کا طریقہ</span></h2>
  <div class="panel prose">
    <h3>Windows 10 / 11 (Chrome or Edge)</h3>
    <ol><li>Open the app’s web address in <b>Microsoft Edge</b> or <b>Google Chrome</b>.</li>
    <li>Click the <b>Install</b> icon at the right end of the address bar (or menu ⋯ → <i>Apps → Install this site as an app</i> in Edge / ⋮ → <i>Cast, save and share → Install page as app</i> in Chrome).</li>
    <li>Confirm. It appears in the Start menu and can be pinned to the taskbar. Open it once while online so the Quran &amp; Hadith data is saved; after that it works offline.</li>
    <li>Windows notifications must be allowed: <i>Settings → System → Notifications</i>.</li></ol>
    <h3>Android (Chrome)</h3>
    <ol><li>Open the web address in Chrome → menu ⋮ → <b>Install app</b> (or <i>Add to Home screen</i>).</li><li>Open the new icon, then <i>Settings → Daily reminder</i> and allow notifications.</li></ol>
    <h3>iPhone / iPad (Safari, iOS 16.4 or later)</h3>
    <ol><li>Open the address in <b>Safari</b> → <b>Share</b> button → <b>Add to Home Screen</b> → Add.</li><li>Launch it from the Home Screen icon (not from Safari). Notifications work only from the installed icon and need a push server for on-time delivery — see the README.</li></ol>
    <h3>Offline use</h3><p>After the first successful load the whole database, fonts and app are stored on the device. Recitation audio is saved for ayahs you have played (if enabled in Settings).</p>
  </div>`;
}
