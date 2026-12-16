// Optional Web Push server (≈100 lines). Not needed for normal use — see README "Notifications".
// It stores only: the push subscription, the chosen HH:MM and the IANA time zone. No content, no identity.
//
//   cd server && npm install
//   npx web-push generate-vapid-keys
//   VAPID_PUBLIC=... VAPID_PRIVATE=... VAPID_SUBJECT=mailto:you@example.com ALLOW_ORIGIN=https://your-app.example npm start
import http from 'node:http';
import fs from 'node:fs';
import webpush from 'web-push';

const { VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT = 'mailto:admin@example.com', ALLOW_ORIGIN = '*', PORT = 8787, DB = './subscriptions.json' } = process.env;
if (!VAPID_PUBLIC || !VAPID_PRIVATE) { console.error('Set VAPID_PUBLIC and VAPID_PRIVATE (npx web-push generate-vapid-keys).'); process.exit(1); }
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

let subs = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : {};
const save = () => fs.writeFileSync(DB, JSON.stringify(subs));
const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const validTz = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };

function readBody(req) {
  return new Promise((res, rej) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 20000) { rej(new Error('too large')); req.destroy(); } }); req.on('end', () => { try { res(JSON.parse(b || '{}')); } catch (e) { rej(e); } }); });
}
http.createServer(async (req, res) => {
  const h = { 'access-control-allow-origin': ALLOW_ORIGIN, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'content-type': 'application/json' };
  if (req.method === 'OPTIONS') { res.writeHead(204, h); return res.end(); }
  try {
    if (req.method === 'GET' && req.url === '/health') { res.writeHead(200, h); return res.end(JSON.stringify({ ok: true, subscribers: Object.keys(subs).length })); }
    if (req.method === 'POST' && req.url === '/subscribe') {
      const { subscription, time, tz } = await readBody(req);
      if (!subscription?.endpoint || !validTime(time) || !validTz(tz)) { res.writeHead(400, h); return res.end('{"error":"bad request"}'); }
      subs[subscription.endpoint] = { subscription, time, tz, last: subs[subscription.endpoint]?.last || null }; save();
      res.writeHead(200, h); return res.end('{"ok":true}');
    }
    if (req.method === 'POST' && req.url === '/unsubscribe') {
      const { endpoint } = await readBody(req); delete subs[endpoint]; save(); res.writeHead(200, h); return res.end('{"ok":true}');
    }
    res.writeHead(404, h); res.end('{"error":"not found"}');
  } catch { res.writeHead(400, h); res.end('{"error":"bad request"}'); }
}).listen(PORT, () => console.log(`push server on :${PORT}, ${Object.keys(subs).length} subscribers`));

function localNow(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
// once a minute: send to everyone whose local time has reached their chosen time and who has not been reminded today
setInterval(async () => {
  for (const [endpoint, s] of Object.entries(subs)) {
    const { date, hm } = localNow(s.tz);
    if (s.last === date || hm < s.time) continue;
    try { await webpush.sendNotification(s.subscription, null, { TTL: 6 * 3600, urgency: 'normal' }); s.last = date; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) delete subs[endpoint]; else console.warn('push failed', e.statusCode || e.message); }
  }
  save();
}, 60 * 1000);
