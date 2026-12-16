// Renders PNG icons from public/icons/icon.svg using a locally installed Chromium (Playwright).
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(ROOT, 'public/icons/icon.svg'), 'utf8').replace('<svg ', '<svg width="100%" height="100%" ');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
async function png(size, file, maskable = false) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = maskable
    ? `<div style="width:${size}px;height:${size}px;background:#0b5d4b;display:grid;place-items:center"><div style="width:${size * 0.72}px;height:${size * 0.72}px">${svg}</div></div>`
    : `<div style="width:${size}px;height:${size}px">${svg}</div>`;
  await page.setContent(`<body style="margin:0;background:transparent">${inner}</body>`);
  await page.screenshot({ path: path.join(ROOT, 'public/icons', file), omitBackground: !maskable }); await page.close();
}
await png(192, 'icon-192.png'); await png(512, 'icon-512.png'); await png(512, 'icon-maskable-512.png', true); await png(180, 'apple-touch-icon.png', true);
await browser.close(); console.log('icons written');
