// Serves the app and keeps the shared models in data/models.json.   node tools/serve.mjs [port]
import http from 'http'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
import { clean } from '../custom.js';
const root = path.resolve(import.meta.dirname, '..'), file = path.join(root, 'data', 'models.json'), port = +process.argv[2] || 8090;
const PAGE = { '/': 'index.html', '/index.html': 'index.html', '/app.css': 'app.css', '/app.js': 'app.js', '/maker.js': 'maker.js', '/store.js': 'store.js', '/stage.js': 'stage.js', '/folds.js': 'folds.js', '/custom.js': 'custom.js', '/mods.js': 'mods.js', '/creatures.js': 'creatures.js', '/themes.js': 'themes.js', '/pictures.js': 'pictures.js', '/eyes.js': 'eyes.js', '/bases.js': 'bases.js', '/reverse.js': 'reverse.js', '/classics.js': 'classics.js', '/open.js': 'open.js', '/wyrm.js': 'wyrm.js', '/tuck.js': 'tuck.js', '/manifest.webmanifest': 'manifest.webmanifest', ...Object.fromEntries(['icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png'].map(f => ['/icons/' + f, 'icons/' + f])), '/three.js': 'node_modules/three/build/three.module.min.js' };
const TYPE = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let models = {}; try { models = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
let rev = Date.now().toString(36);        // changes with every save, so that nothing is sent twice
const save = () => { rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 5); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.new', JSON.stringify(models)); fs.renameSync(file + '.new', file); };
http.createServer((q, a) => {
  const url = q.url.split('?')[0], say = (code, body, type = 'application/json') => { const z = /gzip/.test(q.headers['accept-encoding'] || ''); a.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-crease': '1', ...(z && { 'content-encoding': 'gzip' }) }); a.end(z ? zlib.gzipSync(body) : body); };
  const id = /^\/api\/models\/([a-z0-9]{6,20})$/.exec(url)?.[1];
  if (q.method === 'GET' || q.method === 'HEAD') {
    if (url === '/api/models' && q.url.endsWith('?rev=' + rev)) { a.writeHead(204, { 'x-crease': '1', 'cache-control': 'no-store' }); return a.end(); }
    if (url === '/api/models') a.setHeader('x-rev', rev);
    if (url === '/api/models') return say(200, JSON.stringify(models));
    if (!PAGE[url]) return say(404, 'Not found', 'text/plain');
    let body = fs.readFileSync(path.join(root, PAGE[url]));
    if (PAGE[url] === 'index.html') body = body.toString().replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^"]+/, './three.js').replace('<html ', '<html data-home ');
    return say(200, body, TYPE[path.extname(PAGE[url])]);
  }
  // Only the app itself may write: other websites cannot send this header
  if (!id || q.headers['x-crease'] !== '1') return say(403, '{}');
  if (q.method === 'DELETE') { delete models[id]; save(); return say(200, '{}'); }
  if (q.method !== 'PUT') return say(405, '{}');
  let got = [], size = 0;
  q.on('data', d => { size += d.length; if (size > 200000) { say(413, '{}'); q.destroy(); } else got.push(d); });
  q.on('end', () => { if (size > 200000) return; try { if (!Object.hasOwn(models, id) && Object.keys(models).length >= 500) return say(507, '{}'); models[id] = clean(JSON.parse(Buffer.concat(got))); save(); say(200, '{}'); } catch (e) { say(400, JSON.stringify({ error: String(e.message) })); } });
}).listen(port, '127.0.0.1', () => console.log('Crease: http://localhost:' + port));
