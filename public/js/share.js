// Sharing: plain text (Arabic + Urdu + reference), and a clean PNG card (suitable for WhatsApp).
import * as data from './data.js';
import { settings, TRANSLATIONS } from './settings.js';
import { toast } from './util.js';

export function ayahParts(a) {
  const s = data.surah(a[0]), t = TRANSLATIONS[settings.translation];
  return {
    kind: 'ayah', arabic: a[5], urdu: a[t.col],
    title: `سورۃ ${s[2]} · ${s[1]}`, ref: `Surah ${s[3]} (${s[0]}:${a[1]})`, refUr: `${a[0]}:${a[1]}`,
    foot: `ترجمہ: ${t.name} (${t.author})`, footEn: `Translation: ${t.en}`,
  };
}
export function hadithParts(h) {
  const { col, book, nar } = data.hadithInfo(h);
  return {
    kind: 'hadith', arabic: h.ar, urdu: h.ur,
    title: `${col.ur} · حدیث ${h.n}`, ref: `${col.name}, Hadith ${h.n}`, refUr: `${col.ur}، حدیث نمبر ${h.n}`,
    foot: `راوی: ${nar.ur} ${nar.rz} · ${book.ur} · درجہ: صحیح`, footEn: `Narrator: ${nar.en} · Book ${h.b}: ${book.en} · Grade: Sahih (collection)`,
  };
}
export const partsFor = (kind, ref) => (kind === 'q' ? ayahParts(ref) : hadithParts(ref));

export function shareText(p) {
  const ar = p.kind === 'ayah' ? `﴿ ${p.arabic} ﴾` : p.arabic;
  return `${ar}\n\n${p.urdu}\n\n— ${p.refUr}\n${p.foot}\n${p.ref}\n\n📖 Daily Hidayat`;
}
export async function copyText(p) {
  try { await navigator.clipboard.writeText(shareText(p)); toast('Copied · کاپی ہو گیا'); }
  catch { toast('Could not copy on this device.'); }
}
export async function shareAsText(p) {
  const text = shareText(p);
  if (navigator.share) { try { await navigator.share({ title: 'Daily Hidayat', text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copyText(p);
}

// ------------------------------------------------------------------ image
const C = { ivory: '#fbf6e8', ivory2: '#f3ead2', emerald: '#0b5d4b', ink: '#1d2a25', gold: '#b08a2e', muted: '#66736c' };
const FONT = { quran: '"Amiri Quran","Noto Naskh Arabic",serif', naskh: '"Noto Naskh Arabic","Amiri Quran",serif', urdu: '"Noto Nastaliq Urdu","Noto Naskh Arabic",serif', ui: 'Georgia,"Times New Roman",serif' };

function wrap(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
function star(ctx, cx, cy, r, color) {
  ctx.save(); ctx.fillStyle = color; ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 16; i++) { const rr = i % 2 ? r * 0.62 : r, an = (Math.PI / 8) * i - Math.PI / 2; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

export async function renderImage(p) {
  const W = 1080, PAD = 96, inner = W - PAD * 2;
  const cs = getComputedStyle(document.documentElement);
  const arFont = (p.kind === 'ayah' ? cs.getPropertyValue('--font-quran') : cs.getPropertyValue('--font-hadith')).trim() || (p.kind === 'ayah' ? FONT.quran : FONT.naskh);
  await Promise.all(['400 40px "HidayatCustomArabic"', '400 40px "Scheherazade New"', '400 40px "Amiri Quran"', '400 40px "Noto Naskh Arabic"', '400 32px "Noto Nastaliq Urdu"', '700 32px "Noto Nastaliq Urdu"'].map((f) => document.fonts.load(f, 'ابجد اردو').catch(() => {})));
  const probe = document.createElement('canvas').getContext('2d'); probe.direction = 'rtl';

  // pick the largest sizes that keep the card at a pleasant length
  let arSize = p.kind === 'ayah' ? 60 : 46, urSize = 38, arLines, urLines;
  const layout = () => {
    probe.font = `${arSize}px ${arFont}`; arLines = wrap(probe, p.arabic, inner);
    probe.font = `${urSize}px ${FONT.urdu}`; urLines = wrap(probe, p.urdu, inner);
    return arLines.length * arSize * 1.95 + urLines.length * urSize * 2.15;
  };
  while (layout() > 1500 && arSize > 26) { arSize -= 2; urSize = Math.max(24, urSize - 1); }
  const arH = arLines.length * arSize * 1.95, urH = urLines.length * urSize * 2.15;
  const head = 250, foot = 230, gap = 90;
  const H = Math.max(1180, Math.round(head + arH + gap + urH + foot));

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.ivory); g.addColorStop(1, C.ivory2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.emerald; ctx.lineWidth = 10; ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.strokeRect(54, 54, W - 108, H - 108);
  [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]].forEach(([x, y]) => star(ctx, x, y, 22, C.gold));

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.direction = 'rtl'; ctx.fillStyle = C.emerald; ctx.font = `700 46px ${FONT.urdu}`; ctx.fillText(p.title, W / 2, 168);
  ctx.direction = 'ltr'; ctx.fillStyle = C.gold; ctx.font = `600 28px ${FONT.ui}`; ctx.fillText(p.ref.toUpperCase(), W / 2, 214);

  let y = head + 30;
  ctx.direction = 'rtl'; ctx.fillStyle = p.kind === 'ayah' ? '#06382d' : C.ink; ctx.font = `${arSize}px ${arFont}`;
  arLines.forEach((l) => { y += arSize * 1.95; ctx.fillText(l, W / 2, y - arSize * 0.5); });
  y += gap / 2 - 10; ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 170, y); ctx.lineTo(W / 2 + 170, y); ctx.stroke(); star(ctx, W / 2, y, 11, C.gold);
  y += gap / 2 - 10;
  ctx.fillStyle = C.ink; ctx.font = `${urSize}px ${FONT.urdu}`;
  urLines.forEach((l) => { y += urSize * 2.15; ctx.fillText(l, W / 2, y - urSize * 0.6); });

  ctx.fillStyle = C.muted; ctx.font = `28px ${FONT.urdu}`; ctx.direction = 'rtl';
  const fl = wrap(ctx, p.foot, inner); fl.slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, H - 150 + i * 56));
  ctx.direction = 'ltr'; ctx.font = `italic 26px ${FONT.ui}`; ctx.globalAlpha = 0.65; ctx.fillStyle = C.emerald; ctx.fillText('Daily Hidayat', W / 2, H - 82); ctx.globalAlpha = 1;
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}

export async function shareAsImage(p, name = 'daily-hidayat') {
  try {
    const blob = await renderImage(p);
    const file = new File([blob], `${name}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Daily Hidayat' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Image saved · تصویر محفوظ ہو گئی');
  } catch (e) { console.error(e); toast('Could not create the image on this device.'); }
}
