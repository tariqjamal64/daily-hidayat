// Quick browser smoke test + screenshots:  node tests/smoke.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8099/', out = process.argv[3] || '/tmp';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Asia/Karachi' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto(base); await page.waitForSelector('.card.ayah', { timeout: 20000 });
console.log('title:', await page.title());
console.log('dates:', await page.locator('.dates').innerText());
console.log('ayah ref:', (await page.locator('.ayah .ref').innerText()).replace(/\n/g, ' | '));
console.log('hadith ref:', (await page.locator('.hadith .ref').innerText()).replace(/\n/g, ' | '));
await page.evaluate(() => document.fonts.ready);
console.log('fonts:', await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join(', ')));
await page.screenshot({ path: out + '/desktop.png', fullPage: true });
console.log('errors:', errs);
await browser.close();
