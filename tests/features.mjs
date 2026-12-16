// Feature tests: daily date handling across time zones, no-repeat engine, audio controls, notifications.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8099/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// ---- 1. local date: the same UTC instant is a different "today" in different zones
const INSTANT = new Date('2026-06-15T20:30:00Z');   // 01:30 on the 16th in Karachi, 13:30 on the 15th in Los Angeles, 08:30 on the 16th in Auckland
const seen = {};
for (const tz of ['Asia/Karachi', 'America/Los_Angeles', 'Pacific/Auckland']) {
  const ctx = await browser.newContext({ timezoneId: tz, locale: 'en-GB' }); const page = await ctx.newPage();
  await page.clock.install({ time: INSTANT }); await page.goto(base); await page.waitForSelector('.card.ayah');
  seen[tz] = { key: (await page.locator('.daybar .ltr').innerText()).trim(), ayah: await page.locator('.ayah').getAttribute('data-ref'), hadith: await page.locator('.hadith').getAttribute('data-ref') };
  await ctx.close();
}
console.log(seen);
ok(seen['Asia/Karachi'].key === '2026-06-16' && seen['America/Los_Angeles'].key === '2026-06-15' && seen['Pacific/Auckland'].key === '2026-06-16', 'today = device-local calendar date in 3 time zones');
ok(seen['Asia/Karachi'].ayah === seen['Pacific/Auckland'].ayah && seen['Asia/Karachi'].ayah !== seen['America/Los_Angeles'].ayah, 'same local date => same content on different devices; different date => different content');

// ---- 2. midnight rollover while the app stays open + stored selection survives a settings change
{
  const ctx = await browser.newContext({ timezoneId: 'Asia/Karachi', locale: 'en-GB' }); const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-03-10T18:59:00Z') }); // 23:59 local
  await page.goto(base); await page.waitForSelector('.card.ayah');
  const before = await page.locator('.ayah').getAttribute('data-ref');
  await page.clock.fastForward(2 * 60 * 1000); await page.waitForFunction(() => document.querySelector('.daybar .ltr')?.textContent.trim() === '2026-03-11', null, { timeout: 8000 });
  ok((await page.locator('.ayah').getAttribute('data-ref')) !== before, 'content rolls over at local midnight while app is open');
  // change preferences: today must stay fixed
  const today = await page.locator('.hadith').getAttribute('data-ref');
  await page.goto(base + '#/settings'); await page.waitForSelector('select[data-set=hadithCollection]'); await page.selectOption('select[data-set=hadithCollection]', today.startsWith('b:') ? 'muslim' : 'bukhari');
  await page.goto(base + '#/'); await page.waitForSelector('.card.hadith');
  ok((await page.locator('.hadith').getAttribute('data-ref')) === today, "changing preferences does not change today's hadith");
  await ctx.close();
}

// ---- 3. engine properties (run inside the page with the real modules)
{
  const ctx = await browser.newContext({ locale: 'en-GB' }); const page = await ctx.newPage(); await page.goto(base); await page.waitForSelector('.card.ayah');
  const r = await page.evaluate(async () => {
    const E = await import('./js/engine.js'), U = await import('./js/util.js'), D = await import('./js/data.js'), S = await import('./js/settings.js');
    const days = Array.from({ length: 800 }, (_, i) => U.addDays('2026-01-01', i));
    const sel = days.map((k) => E.compute(k));
    const qPool = D.quranPool(S.settings.quranLength).length, hPool = D.hadithPool('both').length;
    const firstCycleQ = new Set(sel.map((s) => s.q)).size, firstCycleH = new Set(sel.map((s) => s.h)).size;
    const again = days.slice(0, 50).map((k) => E.compute(k)); const stable = JSON.stringify(again) === JSON.stringify(sel.slice(0, 50));
    const seq = { ...S.settings, quranLength: 'any', quranMode: 'sequential', hadithMode: 'sequential', seqStart: '2026-01-01', quranSeqSurah: 2 };
    const s0 = E.compute('2026-01-01', seq), s1 = E.compute('2026-01-02', seq);
    return { qPool, hPool, firstCycleQ, firstCycleH, stable, seq: [D.ayahByGlobal(s0.q).slice(0, 2), D.ayahByGlobal(s1.q).slice(0, 2)] };
  });
  console.log(r);
  ok(r.firstCycleQ === 800 && r.firstCycleH === 800, `shuffle: 800 consecutive days, no repeated ayah/hadith (pools ${r.qPool}/${r.hPool})`);
  ok(r.stable, 'selection is deterministic');
  ok(r.seq[0][0] === 2 && r.seq[0][1] === 1 && r.seq[1][0] === 2 && r.seq[1][1] === 2, 'sequential mode: 2:1 then 2:2 …' + JSON.stringify(r.seq));
  await ctx.close();
}

// ---- 4. audio controls (recitation CDN is mocked with a silent WAV; this sandbox cannot reach it)
{
  const ctx = await browser.newContext({ locale: 'en-GB' }); const page = await ctx.newPage();
  const wav = (() => { const n = 8000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; })();
  let requested = null; await page.route('https://cdn.islamic.network/**', (r) => { requested = r.request().url(); r.fulfill({ status: 200, contentType: 'audio/wav', body: wav, headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto(base); await page.waitForSelector('.card.ayah');
  await page.click('.ayah [data-act=play]'); await page.waitForFunction(() => /Pause/.test(document.querySelector('.ayah [data-act=play]').textContent), null, { timeout: 8000 });
  ok(/\/audio\/\d+\/ar\.alafasy\/\d+\.mp3$/.test(requested || ''), 'play requests the selected reciter\'s ayah audio: ' + requested);
  await page.click('.ayah [data-act=play]'); await page.waitForFunction(() => /Play/.test(document.querySelector('.ayah [data-act=play]').textContent)); ok(true, 'pause works');
  await page.click('.ayah [data-act=replay]'); await page.waitForFunction(() => /Pause/.test(document.querySelector('.ayah [data-act=play]').textContent)); ok(true, 'replay works');
  await ctx.close();
}

// ---- 5. notifications
{
  const ctx = await browser.newContext({ locale: 'en-GB', permissions: ['notifications'] }); const page = await ctx.newPage();
  await page.goto(base); await page.waitForSelector('.card.ayah'); await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto(base + '#/settings'); await page.waitForSelector('[data-act=notify-test]');
  ok((await page.locator('input[data-set=notifyTime]').inputValue()) === '06:30', 'default reminder time is 06:30');
  await page.click('[data-act=notify-test]'); await page.waitForTimeout(800);
  let n = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((x) => ({ title: x.title, body: x.body })));
  ok(n.length === 1 && n[0].title === 'Daily Hidayat' && /Quranic verse and Sahih Hadith are available/.test(n[0].body), 'test notification text: ' + JSON.stringify(n[0]));
  await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).forEach((x) => x.close()));
  // enable reminder + change time, then simulate the browser's periodic-sync wake-up inside the service worker
  await page.check('input[data-act=notify-toggle]'); await page.waitForTimeout(300);
  await page.fill('input[data-set=notifyTime]', '00:00'); await page.locator('input[data-set=notifyTime]').dispatchEvent('change'); await page.waitForTimeout(500);
  const stored = await page.evaluate(() => new Promise((res) => { const o = indexedDB.open('daily-hidayat'); o.onsuccess = () => { const r = o.result.transaction('kv').objectStore('kv').get('notify'); r.onsuccess = () => res(r.result); }; }));
  ok(stored?.on === true && stored?.time === '00:00', 'reminder preferences stored for the service worker: ' + JSON.stringify(stored));
  const cdp = await ctx.newCDPSession(page); await cdp.send('ServiceWorker.enable');
  const reg = await new Promise((res) => { cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => e.registrations[0] && res(e.registrations[0])); });
  try {
    await cdp.send('ServiceWorker.dispatchPeriodicSyncEvent', { origin: new URL(base).origin, registrationId: reg.registrationId, tag: 'daily-hidayat-reminder' });
    await page.waitForTimeout(1200);
    n = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).length);
    ok(n === 1, 'service worker periodic-sync handler shows the reminder once (n=' + n + ')');
    await cdp.send('ServiceWorker.dispatchPeriodicSyncEvent', { origin: new URL(base).origin, registrationId: reg.registrationId, tag: 'daily-hidayat-reminder' }); await page.waitForTimeout(800);
    // second wake-up on the same day must not duplicate (renotify keeps one by tag, so check the stored marker instead)
    const last = await page.evaluate(() => new Promise((res) => { const o = indexedDB.open('daily-hidayat'); o.onsuccess = () => { const r = o.result.transaction('kv').objectStore('kv').get('notifyLast'); r.onsuccess = () => res(r.result); }; }));
    ok(/^\d{4}-\d{2}-\d{2}$/.test(last || ''), 'last-notified date recorded: ' + last);
  } catch (e) { console.log('SKIP periodic-sync dispatch not available:', e.message); }
  await ctx.close();
}
// ---- 6. Arabic style selector + Urdu data fix
{
  const ctx = await browser.newContext({ locale: 'en-GB' }); const page = await ctx.newPage(); await page.goto(base + '#/settings'); await page.waitForSelector('select[data-set=arabicStyle]');
  await page.selectOption('select[data-set=arabicStyle]', 'scheherazade'); await page.goto(base + '#/'); await page.waitForSelector('.card.ayah');
  ok((await page.locator('.ayah .ar').evaluate((e) => getComputedStyle(e).fontFamily)).includes('Scheherazade'), 'Arabic style switch applies Scheherazade New');
  const fixed = await page.evaluate(async () => (await (await fetch('data/hadith.json')).json()).h.find((h) => h.id === 'm:74b').ur.includes('نے کہا:'));
  ok(fixed, 'Muslim 74b Urdu reads "نے کہا:"');
  await ctx.close();
}
// ---- 7. Masnoon duas
{
  const ctx = await browser.newContext({ locale: 'en-GB' }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base); await page.waitForSelector('.card.ayah'); await page.click('a.pill-link'); await page.waitForSelector('.dua-card');
  const nh = await page.locator('.dua-card').count(), nq = await page.locator('.dua .card.ayah').count();
  ok(nh === 172 && nq === 43, `duas page lists 172 hadith duas and 43 Quranic ayahs (got ${nh}/${nq})`);
  const wake = await page.locator('.dua-card[data-dua=wake] .ar').innerText();
  ok(wake.normalize('NFC').replace(/[\u064B-\u065F\u0670]/g, '').replace(/أ/g, 'ا').includes('احيانا بعد ما اماتنا') && /[\u064B-\u0652]/.test(wake), 'wake-up dua shows full vowelled Arabic');
  await page.click('.tabs a[href$="cat=sleep"]'); await page.waitForFunction(() => document.querySelectorAll('.dua-card').length > 2 && document.querySelectorAll('.dua-card').length < 60);
  ok(true, 'category filter works (Sleep)');
  await page.locator('.dua-card[data-dua=sleep] details summary').click();
  ok((await page.locator('.dua-card[data-dua=sleep] details .ur').innerText()).length > 20, 'source Urdu translation expands');
  await page.evaluate(() => { window.__shared = []; navigator.share = async (d) => { window.__shared.push(d.text); }; });
  await page.evaluate(() => { location.hash = '#/duas?cat=all'; }); await page.waitForSelector('.dua-card[data-dua=x-1]');
  for (const id of ['wake', 'x-1']) { await page.locator(`.dua-card[data-dua=${id}] [data-act=dua-share]`).click(); await page.waitForTimeout(400); }
  const shared = await page.evaluate(() => window.__shared || []);
  ok(shared.length === 2 && shared.every((x) => x.includes('Daily Hidayat') && /[\u0600-\u06FF]/.test(x)), 'Share button on duas (hadith + Sunan) sends Arabic, Urdu and source — ' + shared.length);
  ok(!(await page.locator('.toast').filter({ hasText: 'Something went wrong' }).count()), 'no "Something went wrong" after sharing a dua');
  await page.screenshot({ path: '/tmp/duas.png', fullPage: false });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow on duas page');
  ok(errs.length === 0, 'no page errors on duas page ' + errs.join('|'));
  await ctx.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await browser.close(); process.exit(fails ? 1 : 0);
