#!/usr/bin/env node
// Zero-dependency static server for local use:  node scripts/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const PORT = +process.argv[2] || +process.env.PORT || 8080;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  const ext = path.extname(f), headers = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.json' || p === '/sw.js' ? 'no-cache' : 'public, max-age=3600' };
  const body = fs.readFileSync(f);
  if (/json|html|js|css|svg|webmanifest/.test(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) { headers['content-encoding'] = 'gzip'; res.writeHead(200, headers); return res.end(zlib.gzipSync(body)); }
  res.writeHead(200, headers); res.end(body);
}).listen(PORT, () => console.log(`Daily Hidayat on http://localhost:${PORT}`));
