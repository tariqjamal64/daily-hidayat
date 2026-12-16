// Daily reminder.
// Reality check (also documented in the README): a web app cannot be woken at an exact time by the browser alone.
//   1. While the app/installed PWA is open (or its tab is alive) the reminder fires at the chosen minute.
//   2. Installed PWAs on Chrome/Edge (Windows, Android) additionally register "Periodic Background Sync", which lets the
//      service worker show the reminder when the browser decides to wake it (roughly daily, not to-the-minute).
//   3. For a guaranteed on-time reminder (incl. iPhone, where only push works), run the optional push server in /server.
import * as db from './db.js';
import { settings } from './settings.js';
import { url, dateKey, toast } from './util.js';

export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const permission = () => (supported() ? Notification.permission : 'unsupported');
export const BODY = 'آج کی قرآنی آیت اور صحیح حدیث تیار ہیں · Today’s Quranic verse and Sahih Hadith are available.';
let timer;

export async function requestPermission() {
  if (!supported()) return 'unsupported';
  return Notification.permission === 'default' ? Notification.requestPermission() : Notification.permission;
}
export async function show(test = false) {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('Daily Hidayat', {
    body: BODY, tag: 'daily-hidayat', icon: url('icons/icon-192.png'), badge: url('icons/icon-192.png'),
    lang: 'ur', dir: 'rtl', data: { url: url('./') }, renotify: true,
  });
  if (!test) await db.set('kv', 'notifyLast', dateKey());
}
export const test = async () => {
  const p = await requestPermission();
  if (p !== 'granted') return toast(p === 'unsupported' ? 'Notifications are not supported here (on iPhone, install the app to the Home Screen first).' : 'Notification permission was not granted.', 4200);
  await show(true);
};

function msUntil(hhmm) {
  const [h, m] = hhmm.split(':').map(Number); const now = new Date(); const t = new Date(now);
  t.setHours(h, m, 0, 0); if (t <= now) t.setDate(t.getDate() + 1); return t - now;
}
/** (Re)start the in-page timer and mirror the settings into IndexedDB for the service worker. */
export async function sync() {
  clearTimeout(timer);
  await db.set('kv', 'notify', { on: !!settings.notify, time: settings.notifyTime });
  if (!settings.notify || permission() !== 'granted') return;
  const arm = () => { timer = setTimeout(async () => { if ((await db.get('kv', 'notifyLast')) !== dateKey()) await show().catch(() => {}); arm(); }, msUntil(settings.notifyTime) + 500); };
  arm();
  registerPeriodic();
}
async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.periodicSync) return;
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (st.state === 'granted') await reg.periodicSync.register('daily-hidayat-reminder', { minInterval: 6 * 3600 * 1000 });
  } catch { /* not available — the in-page timer / push remain */ }
}
export async function unregisterPeriodic() { try { const reg = await navigator.serviceWorker.ready; await reg.periodicSync?.unregister('daily-hidayat-reminder'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

// ---- optional Web Push (needs the tiny server in /server and public/config.json filled in)
export async function pushConfig() { try { const r = await fetch(url('config.json'), { cache: 'no-store' }); const c = await r.json(); return c.pushServerUrl && c.vapidPublicKey ? c : null; } catch { return null; } }
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
export async function pushSubscribe() {
  const cfg = await pushConfig(); if (!cfg) throw new Error('Push server is not configured.');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.vapidPublicKey) }));
  const res = await fetch(cfg.pushServerUrl.replace(/\/$/, '') + '/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subscription: sub, time: settings.notifyTime, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
  if (!res.ok) throw new Error('Server refused the subscription');
}
export async function pushUnsubscribe() {
  const cfg = await pushConfig(); const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (!sub) return;
  if (cfg) await fetch(cfg.pushServerUrl.replace(/\/$/, '') + '/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe();
}
