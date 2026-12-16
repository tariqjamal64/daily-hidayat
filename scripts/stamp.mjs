#!/usr/bin/env node
// Stamps public/sw.js with a content hash (cache version) and the list of files to precache.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const files = walk(ROOT).map(rel).filter((f) => f !== 'sw.js' && !f.startsWith('data/')).sort();
const h = crypto.createHash('sha256'); for (const f of files) { h.update(f); h.update(fs.readFileSync(path.join(ROOT, f))); }
const version = h.digest('hex').slice(0, 10);
const list = ['./', ...files];
let sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
sw = sw.replace(/\/\*STAMP:BEGIN\*\/[\s\S]*?\/\*STAMP:END\*\//, `/*STAMP:BEGIN*/\nconst VERSION = '${version}';\nconst SHELL_FILES = ${JSON.stringify(list)};\n/*STAMP:END*/`);
fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
console.log('stamped sw.js', version, list.length, 'files');
