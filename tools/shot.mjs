// node tools/shot.mjs <path> <out.png> <width> <height> [scale] [selector]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/workspaces/Programierung/Monitoring/web/')('playwright');
const root = path.resolve(import.meta.dirname, '..'), type = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' };
export const serve = () => new Promise(r => { const s = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'text/plain' }); a.end(b); }); }).listen(0, '127.0.0.1', () => r(s)); });
export const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[1] === import.meta.filename) {
  const [, , p, out, w, h, k = 1] = process.argv, s = await serve(), b = await launch();
  const g = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +k });
  g.on('console', m => m.type() === 'error' && console.log(m.text())); g.on('pageerror', e => console.log('ERR', e.message));
  await g.goto(`http://127.0.0.1:${s.address().port}/${p}`); await g.waitForTimeout(6000);
  await g.screenshot({ path: out }); await b.close(); s.close();
}
