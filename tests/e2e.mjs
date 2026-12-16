// End-to-end checks in real Chromium: desktop + Android-like + iPhone-like viewports, stability, offline, bookmarks, search, settings, share image, dark mode.
import { chromium, devices } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8099/', out = process.argv[3] || '/tmp';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const errs = [];
async function open(ctxOpts, name) {
  const ctx = await browser.newContext({ locale: 'en-GB', timezoneId: 'Asia/Karachi', ...ctxOpts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(name + ' pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push(name + ' console: ' + m.text()); });
  await page.goto(base); await page.waitForSelector('.card.ayah', { timeout: 20000 });
  return { ctx, page };
}
const snapshot = async (page) => ({ ayah: await page.locator('.ayah').getAttribute('data-ref'), hadith: await page.locator('.hadith').getAttribute('data-ref') });

// ---------- desktop
{
  const { ctx, page } = await open({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 }, 'desktop');
  const s1 = await snapshot(page);
  await page.reload(); await page.waitForSelector('.card.ayah');
  const s2 = await snapshot(page);
  ok(JSON.stringify(s1) === JSON.stringify(s2), `same content on re-open: ${JSON.stringify(s1)}`);
  // RTL / fonts
  const ar = page.locator('.ayah .ar'), ur = page.locator('.ayah .ur');
  ok((await ar.evaluate((e) => getComputedStyle(e).direction)) === 'rtl' && (await ur.evaluate((e) => getComputedStyle(e).direction)) === 'rtl', 'Arabic and Urdu are RTL');
  ok((await ar.evaluate((e) => getComputedStyle(e).fontFamily)).includes('Amiri Quran'), 'Quran uses Amiri Quran');
  ok((await ur.evaluate((e) => getComputedStyle(e).fontFamily)).includes('Nastaliq'), 'Urdu uses Nastaliq');
  ok(await page.evaluate(() => document.fonts.check('36px "Amiri Quran"', 'ٱللَّهُ') && document.fonts.check('22px "Noto Nastaliq Urdu"', 'اردو')), 'fonts loaded (bundled, no CDN)');
  ok((await ar.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))) > (await ur.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))), 'Quran Arabic larger than Urdu');
  // Urdu directly below Arabic
  const ab = await ar.boundingBox(), ub = await ur.boundingBox(); ok(ub.y > ab.y + ab.height - 2, 'Urdu translation is below the Arabic');
  // header
  const dates = await page.locator('.dates').innerText(); ok(/2026/.test(dates) && /1448/.test(dates), 'Gregorian + Hijri date in header: ' + dates.replace(/\n/g, ' | '));
  // reflection label
  ok((await page.locator('.reflect').innerText()).includes('Editorial reflection'), 'reflection labelled as editorial');
  // translation switch
  const kanz = await page.locator('.ayah .ur').innerText();
  await page.goto(base + '#/settings'); await page.waitForSelector('select[data-set=translation]');
  await page.selectOption('select[data-set=translation]', 'jalandhari'); await page.goto(base + '#/'); await page.waitForSelector('.card.ayah');
  const jal = await page.locator('.ayah .ur').innerText(); ok(kanz !== jal, 'translation switch changes Urdu text');
  ok((await page.locator('.ayah .trans').innerText()).includes('جالندھری'), 'translation attribution shown');
  // bookmarks
  await page.click('.ayah [data-act=bookmark]'); await page.click('.hadith [data-act=bookmark]');
  await page.goto(base + '#/bookmarks'); await page.waitForSelector('.item');
  ok((await page.locator('.item').count()) === 1, 'bookmarked ayah listed'); await page.click('[data-tab=h]'); await page.waitForSelector('.item');
  ok((await page.locator('.item').count()) === 1, 'bookmarked hadith listed');
  // search
  await page.goto(base + '#/search?q=2%3A255'); await page.waitForSelector('.item'); ok((await page.locator('.item').first().innerText()).includes('Al-Baqara'), 'search 2:255 -> Al-Baqara');
  await page.goto(base + '#/search?q=' + encodeURIComponent('بقرہ')); await page.waitForSelector('.item'); ok((await page.locator('.item .t').first().innerText()).includes('Baqara'), 'search Urdu surah name');
  await page.goto(base + '#/search?q=' + encodeURIComponent('صبر')); await page.waitForSelector('.item'); ok((await page.locator('.item').count()) > 5, 'Urdu keyword search returns results');
  await page.goto(base + '#/search?q=' + encodeURIComponent('Bukhari 6018')); await page.waitForSelector('.item'); ok((await page.locator('.item .t').first().innerText()).includes('6018'), 'search "Bukhari 6018"');
  await page.goto(base + '#/search?q=' + encodeURIComponent('Aisha')); await page.waitForSelector('.item'); ok((await page.locator('.item').count()) > 10, 'search by narrator');
  // previous / next
  await page.goto(base + '#/'); await page.waitForSelector('.card.ayah'); const today = await snapshot(page);
  await page.click('.nav a[aria-label="Previous day"]'); await page.waitForFunction(() => /ago/.test(document.querySelector('.daybar .chip')?.textContent || '')); const prev = await snapshot(page);
  ok(JSON.stringify(prev) !== JSON.stringify(today), 'previous day shows different content');
  await page.click('.nav a[aria-label="Today\'s content"]'); await page.waitForFunction(() => /Today/.test(document.querySelector('.daybar .chip')?.textContent || ''));
  ok(JSON.stringify(await snapshot(page)) === JSON.stringify(today), 'today button returns to today');
  ok((await page.locator('.nav a[aria-label^="Next day"]').getAttribute('aria-disabled')) === null, 'next day enabled (scheduled)');
  await page.goto(base + '#/day/2026-12-30'); await page.waitForSelector('.card.ayah'); ok((await page.locator('.daybar .chip').innerText()).includes('Today'), 'unscheduled future date is refused (redirects to today)');
  // image share
  await page.goto(base + '#/'); await page.waitForSelector('.card.ayah');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.ayah [data-act=image]')]);
  await dl.saveAs(out + '/ayah-card.png'); ok(true, 'share image generated: ' + dl.suggestedFilename());
  const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.hadith [data-act=image]')]); await dl2.saveAs(out + '/hadith-card.png');
  // backup export
  await page.goto(base + '#/settings'); await page.waitForSelector('[data-act=export]');
  const [dl3] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]); const fs = await import('node:fs'); await dl3.saveAs(out + '/backup.json');
  const bk = JSON.parse(fs.readFileSync(out + '/backup.json', 'utf8')); ok(Object.keys(bk.bookmarks).length === 2 && bk.app === 'daily-hidayat', 'backup export contains bookmarks');
  await page.screenshot({ path: out + '/settings.png', fullPage: true });
  // offline
  await page.goto(base + '#/'); await page.waitForSelector('.card.ayah');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(1500);
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.card.ayah', { timeout: 15000 });
  ok(JSON.stringify(await snapshot(page)) === JSON.stringify(today), 'works offline after reload, same content');
  ok((await page.locator('.offline-pill').count()) === 1, 'offline indicator shown');
  await page.goto(base + '#/search?q=' + encodeURIComponent('نماز')); await page.waitForSelector('.item'); ok(true, 'search works offline');
  await ctx.setOffline(false);
  await ctx.close();
}
// ---------- Android-like & iPhone-like
for (const [name, dev] of [['android', devices['Pixel 7']], ['iphone', devices['iPhone 13']]]) {
  const { ctx, page } = await open({ ...dev, locale: 'en-GB', timezoneId: 'Asia/Karachi' }, name);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(overflow <= 1, `${name}: no horizontal overflow (${overflow}px)`);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  await ctx.close();
}
// ---------- dark mode
{
  const { ctx, page } = await open({ viewport: { width: 420, height: 900 }, colorScheme: 'dark' }, 'dark');
  await page.screenshot({ path: out + '/dark.png' }); await ctx.close();
}
console.log('errors:', errs); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await browser.close(); process.exit(fails ? 1 : 0);
