// Backup / restore of everything the user created: settings, bookmarks, and day history.
import * as db from './db.js';
import * as S from './settings.js';
import { toast } from './util.js';

export async function exportAll() {
  const [bm, days] = await Promise.all([db.all('bookmarks'), db.all('days')]);
  return { app: 'daily-hidayat', format: 1, exportedAt: new Date().toISOString(), settings: S.settings, bookmarks: Object.fromEntries(bm), days: Object.fromEntries(days) };
}
export async function download() {
  const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `daily-hidayat-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function restore(file) {
  const j = JSON.parse(await file.text());
  if (j.app !== 'daily-hidayat' || j.format !== 1 || typeof j.bookmarks !== 'object') throw new Error('This is not a Daily Hidayat backup file.');
  for (const [k, v] of Object.entries(j.bookmarks)) if (/^(q:\d+:\d+|h:[bm]:\w+)$/.test(k) && v && typeof v === 'object') await db.set('bookmarks', k, v);
  for (const [k, v] of Object.entries(j.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && v.q && v.h && !(await db.get('days', k))) await db.set('days', k, v);
  if (j.settings && typeof j.settings === 'object') await S.update(Object.fromEntries(Object.entries(j.settings).filter(([k]) => k in S.DEFAULTS)));
  toast('Backup restored · بیک اپ بحال ہو گیا');
}
