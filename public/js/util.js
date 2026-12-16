// Small shared helpers: escaping, dates (always the user's LOCAL calendar date), Hijri formatting, icons, toasts.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const url = (rel) => new URL(rel, document.baseURI).href;

const pad = (n) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' for the device's local calendar date. */
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parts = (k) => k.split('-').map(Number);
/** Whole days since 1970-01-01 for a local date key (UTC arithmetic => immune to DST changes). */
export const dayNum = (k) => { const [y, m, d] = parts(k); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const addDays = (k, n) => { const [y, m, d] = parts(k); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
export const isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(Date.parse(k + 'T00:00:00Z'));

export function gregorian(k, locale = 'en-GB') {
  const [y, m, d] = parts(k);
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}
/** Hijri date (Umm al-Qura). `offset` lets the user align with local moon sighting (-2..+2 days). */
export function hijri(k, offset = 0, locale = 'ur') {
  try {
    const [y, m, d] = parts(k);
    const dt = new Date(Date.UTC(y, m - 1, d + offset, 12));
    return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt);
  } catch { return ''; }
}

// seeded PRNG helpers (deterministic daily picks)
export function hash32(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// normalisation for searching Urdu / Arabic text
const DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏﻿]/g;
export function normAr(s) {
  return String(s).replace(DIAC, '').replace(/[آأإٱ]/g, 'ا').replace(/[ىيیے]/g, 'ی')
    .replace(/[كک]/g, 'ک').replace(/[هہۃةھ]/g, 'ہ').replace(/[ؤ]/g, 'و').replace(/\s+/g, ' ').trim().toLowerCase();
}

const I = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
export const icon = {
  settings: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  prev: I('<path d="M15 18l-6-6 6-6"/>'), next: I('<path d="M9 18l6-6-6-6"/>'),
  today: I('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><circle cx="12" cy="15" r="1.6"/>'),
  bookmark: I('<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  share: I('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
  image: I('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.8"/><path d="M21 15l-5-5L5 21"/>'),
  copy: I('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  play: I('<path d="M7 4l13 8-13 8z"/>'), pause: I('<path d="M8 4v16M16 4v16"/>'),
  replay: I('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  speak: I('<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  download: I('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'),
};

let toastTimer;
export function toast(msg, ms = 2600) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.append(el); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), ms);
}
