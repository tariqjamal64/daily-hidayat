// Quran recitation (ayah-by-ayah audio from the AlQuran.cloud / Islamic Network CDN) with play, pause, replay,
// optional offline caching, and optional text-to-speech for the Urdu hadith translation.
import { settings, RECITERS } from './settings.js';
import { toast } from './util.js';

const AUDIO_CACHE = 'hidayat-audio';
const el = new Audio(); el.preload = 'none';
let current = null, objUrl = null;
const subs = new Set();
export const onState = (fn) => (subs.add(fn), () => subs.delete(fn));
const emit = (state, extra = {}) => subs.forEach((fn) => fn({ id: current, state, ...extra }));

export const ayahAudioUrl = (a, reciter = settings.reciter) => {
  const r = RECITERS.find((x) => x[0] === reciter) || RECITERS[0];
  return `https://cdn.islamic.network/quran/audio/${r[3]}/${r[0]}/${a[2]}.mp3`;
};

async function cachedBlobUrl(u) {
  try { const c = await caches.open(AUDIO_CACHE); const m = await c.match(u); if (m) return URL.createObjectURL(await m.blob()); } catch {}
  return null;
}
async function cacheInBackground(u) {
  if (!settings.cacheAudio || !('caches' in self)) return;
  try { const c = await caches.open(AUDIO_CACHE); if (await c.match(u)) return; const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch { /* streaming still works */ }
}
export async function isCached(a) { try { return !!(await (await caches.open(AUDIO_CACHE)).match(ayahAudioUrl(a))); } catch { return false; } }

export async function play(a, id) {
  stopSpeech();
  if (current === id && el.src && !el.ended) { try { await el.play(); } catch {} return; }
  el.pause(); if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
  current = id; emit('loading');
  const u = ayahAudioUrl(a);
  objUrl = await cachedBlobUrl(u);
  el.src = objUrl || u;
  try { await el.play(); if (!objUrl) cacheInBackground(u); }
  catch (e) { emit('error'); toast(navigator.onLine ? 'Could not play the recitation. Please try again.' : 'Offline: this recitation has not been saved on the device yet.'); }
}
export const pause = () => { el.pause(); };
export async function replay(a, id) { current = id; if (!el.src || current !== id) return play(a, id); el.currentTime = 0; try { await el.play(); } catch { play(a, id); } }
export const isPlaying = () => !el.paused && !el.ended;
el.addEventListener('playing', () => emit('playing'));
el.addEventListener('pause', () => { if (!el.ended) emit('paused'); });
el.addEventListener('ended', () => emit('ended'));
el.addEventListener('error', () => { if (el.src) emit('error'); });
el.addEventListener('timeupdate', () => emit('progress', { p: el.duration ? el.currentTime / el.duration : 0 }));

// ---- optional: device text-to-speech for the Urdu hadith translation (not a recitation; labelled as such in the UI)
let voices = [];
const loadVoices = () => { voices = speechSynthesis?.getVoices?.() || []; };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
export const urduVoice = () => voices.find((v) => /^ur/i.test(v.lang)) || null;
export const canSpeakUrdu = () => 'speechSynthesis' in window && !!urduVoice();
export function speakUrdu(text) {
  const v = urduVoice(); if (!v) return false;
  el.pause(); speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.9;
  u.onend = u.onerror = () => emit('speech-ended'); speechSynthesis.speak(u); return true;
}
export function stopSpeech() { try { speechSynthesis.cancel(); } catch {} }
