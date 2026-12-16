import * as db from './db.js';
import * as S from './settings.js';
import * as data from './data.js';
import * as engine from './engine.js';
import * as audio from './audio.js';
import * as share from './share.js';
import * as notify from './notify.js';
import * as backup from './backup.js';
import * as V from './views.js';
import { $, $$, esc, icon, dateKey, addDays, gregorian, hijri, toast, isKey, url } from './util.js';

const app = document.getElementById('app');
let route = { name: 'home', key: dateKey() };
let installEvt = null, lastSched = null, renderToken = 0;
const ui = { bmTab: 'q', q: '', scope: 'all', page: 1 };

/* ---------------------------------------------------------------- shell */
function shell(inner, nav) {
  const today = dateKey(), k = nav?.key || today;
  const hj = hijri(k, S.settings.hijriOffset, 'ur');
  const prev = nav?.prev, next = nav?.next;
  const cur = route.name;
  return `<header class="top"><div class="top-in">
      <div class="brand"><h1>Daily Hidayat<small lang="ur" dir="rtl">ڈیلی ہدایت</small></h1>
        <div class="dates"><span>${esc(gregorian(k))}</span><span class="hj" lang="ur" dir="rtl" title="Hijri date">${esc(hj)}</span>${navigator.onLine ? '' : '<span class="offline-pill">Offline</span>'}</div></div>
      <a class="pill-link" href="#/duas" ${cur === 'duas' ? 'aria-current="page"' : ''}>Duas <span lang="ur" dir="rtl">دعائیں</span></a>
      <a class="icon-btn" href="#/settings" aria-label="Settings">${icon.settings}</a></div></header>
    <main id="main" tabindex="-1">${inner}</main>
    <nav class="nav" aria-label="Primary">
      <a href="#/day/${prev || ''}" ${prev ? '' : 'disabled aria-disabled="true"'} aria-label="Previous day">${icon.prev}<span>Previous<br><span class="ur-sm" lang="ur">پچھلا دن</span></span></a>
      <a href="#/" ${cur === 'home' && (!nav || nav.isToday) ? 'aria-current="page"' : ''} aria-label="Today's content">${icon.today}<span>Today<br><span class="ur-sm" lang="ur">آج</span></span></a>
      <a href="#/day/${next || ''}" ${next ? '' : 'disabled aria-disabled="true"'} aria-label="Next day (only if scheduled)">${icon.next}<span>Next<br><span class="ur-sm" lang="ur">اگلا دن</span></span></a>
      <a href="#/bookmarks" ${cur === 'bookmarks' ? 'aria-current="page"' : ''} aria-label="Bookmarks">${icon.bookmark}<span>Saved<br><span class="ur-sm" lang="ur">محفوظ</span></span></a>
      <a href="#/search" ${cur === 'search' ? 'aria-current="page"' : ''} aria-label="Search">${icon.search}<span>Search<br><span class="ur-sm" lang="ur">تلاش</span></span></a>
      <a href="#/settings" ${cur === 'settings' ? 'aria-current="page"' : ''} aria-label="Settings">${icon.settings}<span>Settings<br><span class="ur-sm" lang="ur">ترتیبات</span></span></a>
    </nav>`;
}
const navFor = async (key) => {
  const last = lastSched || (lastSched = await engine.ensureSchedule());
  const ok = (k) => k >= '2020-01-01' && k <= last;
  return { key, prev: ok(addDays(key, -1)) ? addDays(key, -1) : null, next: ok(addDays(key, 1)) ? addDays(key, 1) : null, isToday: key === dateKey() };
};

function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/'; const [path, qs] = h.split('?'); const q = new URLSearchParams(qs || ''); const p = path.split('/').filter(Boolean);
  if (!p.length) return { name: 'home', key: dateKey() };
  if (p[0] === 'day') return { name: 'home', key: isKey(p[1] || '') ? p[1] : dateKey() };
  if (p[0] === 'bookmarks') return { name: 'bookmarks', tab: q.get('tab') || ui.bmTab };
  if (p[0] === 'search') return { name: 'search', q: q.get('q') || '', scope: q.get('scope') || 'all' };
  if (p[0] === 'settings') return { name: 'settings' };
  if (p[0] === 'item') return { name: 'item', kind: p[1], ref: decodeURIComponent(p.slice(2).join('/')) };
  if (p[0] === 'surah') return { name: 'surah', n: +p[1] };
  if (p[0] === 'duas') return { name: 'duas', cat: q.get('cat') || 'all' };
  if (p[0] === 'about') return { name: 'about' };
  if (p[0] === 'install') return { name: 'install' };
  return { name: 'home', key: dateKey() };
}

async function render(keepScroll = false) {
  const token = ++renderToken, y = window.scrollY;
  route = parseHash();
  try {
    let inner = '', nav = null;
    switch (route.name) {
      case 'home': { const r = await V.home(route.key); if (r.redirect) { history.replaceState(null, '', '#/'); toast('That day is not scheduled yet.'); return render(); } inner = r.html; nav = { key: route.key, ...r.nav }; break; }
      case 'bookmarks': ui.bmTab = route.tab; inner = await V.bookmarks(route.tab); nav = await navFor(dateKey()); break;
      case 'search': ui.q = route.q; ui.scope = route.scope; inner = V.searchPage(ui.q, ui.scope, ui.page); nav = await navFor(dateKey()); break;
      case 'settings': inner = await V.settingsPage(!!installEvt); nav = await navFor(dateKey()); break;
      case 'item': inner = V.item(route.kind, route.ref); nav = await navFor(dateKey()); break;
      case 'duas': inner = V.duasPage(route.cat); nav = await navFor(dateKey()); break;
      case 'surah': inner = V.surahPage(route.n, ui.page); nav = await navFor(dateKey()); break;
      case 'about': inner = V.aboutPage(); nav = await navFor(dateKey()); break;
      case 'install': inner = V.installPage(); nav = await navFor(dateKey()); break;
    }
    if (token !== renderToken) return;
    app.innerHTML = shell(inner, nav);
    document.title = route.name === 'home' ? 'Daily Hidayat — ڈیلی ہدایت' : 'Daily Hidayat';
    window.scrollTo(0, keepScroll ? y : 0);
    syncAudioUI();
  } catch (e) { showError(e); }
}
function showError(e) {
  console.error(e);
  const noData = e?.code === 'NO_DATA';
  app.innerHTML = `<header class="top"><div class="top-in"><div class="brand"><h1>Daily Hidayat</h1></div></div></header>
    <main><div class="notice err"><p><b>${noData ? 'Content not available yet' : 'Something went wrong'}</b></p><p>${esc(e?.message || String(e))}</p>
    <p><button class="btn primary" type="button" data-act="reload">Try again</button></p></div></main>`;
}

/* ---------------------------------------------------------------- audio UI */
const audioState = {};
function syncAudioUI() {
  $$('[data-act="play"]').forEach((b) => {
    const id = b.dataset.audio, st = audioState[id] || 'idle', playing = st === 'playing';
    b.innerHTML = `${playing ? icon.pause : icon.play}<span data-lbl>${st === 'loading' ? 'Loading…' : playing ? 'Pause · رکیں' : 'Play · سنیں'}</span>`;
  });
}
audio.onState(({ id, state, p }) => {
  if (state === 'progress') { const bar = document.querySelector(`[data-progress="${id}"]`); if (bar) { bar.hidden = false; bar.firstElementChild.style.width = Math.round((p || 0) * 100) + '%'; } return; }
  for (const k of Object.keys(audioState)) if (k !== id) audioState[k] = 'idle';
  audioState[id] = state === 'ended' || state === 'error' ? 'idle' : state; syncAudioUI();
});

/* ---------------------------------------------------------------- events */
const cardRef = (el) => { const c = el.closest('.card'); if (!c) return null; const kind = c.dataset.kind; const ref = kind === 'q' ? data.ayahAt(...c.dataset.ref.split(':').map(Number)) : data.hadithById(c.dataset.ref); return { c, kind, ref }; };

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-act],[data-set-val]'); if (!t) return;
  if (t.dataset.setVal) { const [k, v] = t.dataset.setVal.split(':'); await S.update({ [k]: v }); return render(true); }
  const act = t.dataset.act, cr = cardRef(t);
  try {
    switch (act) {
      case 'dua-share': { const txt = V.duaShareText(t.dataset.dua); if (navigator.share) { try { await navigator.share({ title: 'Daily Hidayat', text: txt }); } catch (e) { if (e?.name !== 'AbortError') { try { await navigator.clipboard.writeText(txt); toast('Copied · کاپی ہو گیا'); } catch { toast('Could not share on this device.'); } } } } else { try { await navigator.clipboard.writeText(txt); toast('Copied · کاپی ہو گیا'); } catch { toast('Could not copy on this device.'); } } break; }
      case 'dua-copy': { try { await navigator.clipboard.writeText(V.duaShareText(t.dataset.dua)); toast('Copied · کاپی ہو گیا'); } catch { toast('Could not copy on this device.'); } break; }
      case 'reload': location.reload(); break;
      case 'font-clear': await S.clearCustomFont(); toast('Font removed'); render(true); break;
      case 'play': { const a = cr?.ref; const id = t.dataset.audio; (audioState[id] === 'playing') ? audio.pause() : audio.play(a, id); break; }
      case 'replay': audio.replay(cr.ref, t.dataset.audio); break;
      case 'speak': audio.speakUrdu(cr.ref.ur); break;
      case 'bookmark': {
        const key = cr.kind === 'q' ? `q:${cr.ref[0]}:${cr.ref[1]}` : `h:${cr.ref.id}`;
        if (V.bookmarkSet.has(key)) { await db.del('bookmarks', key); V.bookmarkSet.delete(key); toast('Removed · ہٹا دیا گیا'); }
        else { await db.set('bookmarks', key, { at: Date.now() }); V.bookmarkSet.add(key); toast('Saved · محفوظ ہو گیا'); }
        $$(`.card[data-ref="${cr.c.dataset.ref}"][data-kind="${cr.kind}"] [data-act="bookmark"]`).forEach((b) => { const on = V.bookmarkSet.has(key); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Saved' : 'Save'; });
        break; }
      case 'share': share.shareAsText(share.partsFor(cr.kind, cr.ref)); break;
      case 'copy': share.copyText(share.partsFor(cr.kind, cr.ref)); break;
      case 'image': toast('Creating image…', 1500); share.shareAsImage(share.partsFor(cr.kind, cr.ref), cr.kind === 'q' ? `ayah-${cr.ref[0]}-${cr.ref[1]}` : `hadith-${cr.ref.id.replace(':', '-')}`); break;
      case 'bm-tab': location.hash = `#/bookmarks?tab=${t.dataset.tab}`; break;
      case 'scope': ui.page = 1; location.hash = `#/search?q=${encodeURIComponent(ui.q)}&scope=${t.dataset.scope}`; break;
      case 'more': ui.page++; await render(true); break;
      case 'repick': await engine.resetFuture(dateKey(), true); lastSched = null; toast('Today’s content re-picked'); await render(true); break;
      case 'notify-test': await notify.test(); break;
      case 'push-on': try { await notify.pushSubscribe(); toast('Push reminders enabled'); } catch (e) { toast(e.message, 4000); } break;
      case 'export': await backup.download(); break;
      case 'sync': { const r = await data.syncData(); toast(r.updated ? 'Content updated — reloading…' : r.error ? 'Could not check right now.' : r.reason === 'offline' ? 'You are offline.' : 'Content is up to date.'); if (r.updated) setTimeout(() => location.reload(), 1200); break; }
      case 'install': if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(true); } break;
    }
  } catch (e) { console.error(e); toast('Something went wrong. Please try again.'); }
});

document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.act === 'font-upload') { try { const n = await S.saveCustomFont(t.files[0]); await S.update({ arabicStyle: 'indopak' }); toast('Font loaded: ' + n); } catch { toast('That file is not a usable font.', 4000); } t.value = ''; render(true); return; }
  if (t.dataset.act === 'import') { try { await backup.restore(t.files[0]); await V.loadBookmarks(); lastSched = null; render(true); } catch (e) { toast(e.message || 'Could not read that file.', 4000); } t.value = ''; return; }
  if (t.dataset.act === 'notify-toggle') {
    if (t.checked) { const p = await notify.requestPermission(); if (p !== 'granted') { t.checked = false; toast('Permission was not granted.'); return; } }
    await S.update({ notify: t.checked }); await notify.sync(); if (!t.checked) notify.unregisterPeriodic(); toast(t.checked ? `Reminder set for ${S.settings.notifyTime}` : 'Reminder off'); return;
  }
  if (t.dataset.set) await applySetting(t);
});
document.addEventListener('input', (ev) => { const t = ev.target; if (t.type === 'range' && t.dataset.set) { const lbl = t.closest('.row').querySelector('small .num'); if (lbl) lbl.textContent = t.value; applySetting(t, true); } });

const SELECTION = new Set(['quranMode', 'quranLength', 'hadithMode', 'hadithCollection', 'quranSeqSurah']);
async function applySetting(t, light = false) {
  const k = t.dataset.set; let v = t.type === 'checkbox' ? t.checked : t.type === 'range' || /^(hijriOffset|quranSeqSurah)$/.test(k) ? Number(t.value) : t.value;
  const patch = { [k]: v };
  if (k === 'quranMode' || k === 'hadithMode') { if (v === 'sequential' && !S.settings.seqStart) patch.seqStart = dateKey(); }
  await S.update(patch);
  if (SELECTION.has(k)) { await engine.resetFuture(dateKey(), false); lastSched = null; toast('Saved — takes effect from tomorrow'); }
  if (k === 'notifyTime') { await notify.sync(); toast(`Reminder time: ${v}`); }
  if (light) return;
  if (k !== 'notifyTime') render(true);
}

document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('[data-form="search"]'); if (!f) return; ev.preventDefault(); ui.page = 1;
  location.hash = `#/search?q=${encodeURIComponent(new FormData(f).get('q') || '')}&scope=${ui.scope}`;
});
window.addEventListener('hashchange', () => { ui.page = 1; render(); });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (route.name === 'settings') render(true); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('Installed · انسٹال ہو گیا'); });
window.addEventListener('online', async () => { const r = await data.syncData(); if (r.updated) toast('Content updated — reload to apply.', 5000); render(true); });
window.addEventListener('offline', () => render(true));
// roll over at midnight / when returning to a long-open tab
const tick = () => { if (route.name === 'home' && !location.hash.includes('/day/') && route.key !== dateKey()) { lastSched = null; render(); } };
setInterval(tick, 60 * 1000); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());

/* ------------------------------------------------------------------ boot */
async function boot() {
  try {
    await S.load(); S.applyAppearance(); S.loadCustomFont();
    await data.loadAll(); await V.loadBookmarks();
    await render();
    db.persist();
    notify.sync();
    data.syncData().then((r) => { if (r.updated) toast('New content downloaded — reload to apply.', 5000); });
  } catch (e) { showError(e); }
}
boot();

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let notified = false;
  // A new service worker has taken over (it activates immediately) => this page still runs the old code.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !notified) { notified = true; showUpdateBanner(); }
  });
  navigator.serviceWorker.register('sw.js', { scope: './' }).then((reg) => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
  }).catch((e) => console.warn('SW registration failed', e));
}
function showUpdateBanner() {
  if (document.getElementById('update-banner')) return;
  const b = document.createElement('div'); b.id = 'update-banner'; b.className = 'toast'; b.style.cssText = 'display:flex;gap:12px;align-items:center;pointer-events:auto';
  b.innerHTML = '<span>A new version is ready · نیا ورژن تیار ہے</span><button class="btn primary" type="button" data-act="reload" style="min-height:34px;padding:4px 14px">Reload</button>';
  document.body.append(b);
}
