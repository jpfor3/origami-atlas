// Contrast of every text and icon, measured on the drawn page: gradients, see-through parts and the 3D picture count.   node tools/check-contrast.mjs <base url> [theme] [folder for pictures]
import { launch } from './shot.mjs';
const [, , url, th = 'soft', out] = process.argv, b = await launch(), found = new Map(), errs = []; setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 110000).unref();
let seen = 0;
async function look(g, name) {
  await g.waitForTimeout(350);
  if (out) await g.screenshot({ path: `${out}/c-${name}.png` });
  const items = await g.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
    const fade = e => { let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; }, list = [], root = document.querySelector('.view');
    const shown = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest(':disabled,.gone,[hidden]');
    const top = (e, r) => { const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !h || getComputedStyle(e).pointerEvents === 'none' || h === e || e.contains(h) || h.contains(e) || h.tagName === 'CANVAS'; };
    const add = (e, r, c, need, what) => { const x = Math.max(0, r.x), y = Math.max(0, r.y), w = Math.min(innerWidth, r.right) - x, h = Math.min(innerHeight, r.bottom) - y; if (w < 3 || h < 3 || !top(e, r)) return; const col = rgb(c); list.push({ x, y, w, h, col, a: col[3] / 255 * fade(e), need, what }); };
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.textContent.trim() || !shown(e) || e.closest('svg,option,style')) continue; const q = document.createRange(); q.selectNodeContents(n); const s = getComputedStyle(e), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700); add(e, q.getBoundingClientRect(), s.color, big ? 3 : 4.5, 'text "' + n.textContent.trim().slice(0, 26) + '" .' + (e.className?.toString() || e.tagName + ' in .' + e.parentElement.className)); }
    for (const e of root.querySelectorAll('input:not([type=range],[type=color],[type=file]),textarea')) if (shown(e)) { const s = getComputedStyle(e, e.value ? null : '::placeholder'); add(e, e.getBoundingClientRect(), s.color, 4.5, 'field "' + (e.value || e.placeholder).slice(0, 26) + '"'); }
    for (const e of root.querySelectorAll('button svg,.stamp svg,.kind svg,.tip svg')) if (shown(e)) { const p = e.querySelector('path,rect,polygon,line'); if (!p || e.closest('.mods,.papers')) continue; const s = getComputedStyle(p); const c = s.stroke !== 'none' ? s.stroke : s.fill; add(e, e.getBoundingClientRect(), c, 3, 'icon in "' + (e.closest('button,.kind')?.ariaLabel || e.closest('button,.kind')?.textContent.trim().slice(0, 20) || '') + '"'); }
    return list;
  });
  const tag = await g.addStyleTag({ content: '*{color:transparent!important;transition:none!important}::placeholder{color:transparent!important}.view svg:not(.over){visibility:hidden!important}' });
  const shot = 'data:image/png;base64,' + (await g.screenshot()).toString('base64'); await tag.evaluate(t => t.remove());
  const res = await g.evaluate(async ([src, items]) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const k = im.width / innerWidth, L = c => c.reduce((s, v, i) => s + ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][i], 0);
    return items.map(t => { const d = x.getImageData(t.x * k, t.y * k, Math.max(1, t.w * k), Math.max(1, t.h * k)).data, all = []; for (let i = 0; i < d.length; i += 4 * 7) { const g = [d[i], d[i + 1], d[i + 2]], f = t.col.slice(0, 3).map((v, j) => v * t.a + g[j] * (1 - t.a)), a = L(f), z = L(g); all.push((Math.max(a, z) + .05) / (Math.min(a, z) + .05)); } all.sort((a, b) => a - b); return { what: t.what, need: t.need, k: all[Math.floor(all.length * .05)] }; }); }, [shot, items]);
  for (const r of res) { seen++; if (r.k < r.need) { const o = found.get(r.what); if (!o || o.k > r.k) found.set(r.what, { ...r, where: name }); } }
}
const page = async () => { const g = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); g.setDefaultTimeout(9000); g.on('pageerror', e => errs.push(e.message)); await g.addInitScript(t => { localStorage.setItem('crease-theme', t); localStorage.setItem('crease-folded', '["swan","dragon"]'); }, th); await g.goto(url); await g.waitForSelector('.sheet'); return g; };
const go = (g, ...a) => g.evaluate(a => { __apps[0].home(); __apps[0].go(...a); }, a);
async function models() { const g = await page(); const ids = await g.evaluate(async () => (await import('./folds.js')).MODELS.map(m => m.id)); for (const id of ids) { await go(g, 'model', id); await look(g, 'model-' + id); } for (const id of ['swan', 'crane', 'rabbit']) { await go(g, 'step', id, 1, .5); await look(g, 'step-' + id); await go(g, 'model', id); await g.tap('.tabs button >> nth=1'); await look(g, 'plan-' + id); } }
async function rest() {
  const g = await page(); await look(g, 'library'); await g.tap('.cols [data-n="4"]'); await look(g, 'library-4'); await g.fill('input[type=search]', 'zzz'); await look(g, 'library-none'); await g.fill('input[type=search]', '');
  for (const f of await g.evaluate(async () => (await import('./folds.js')).FOLDS.map(m => m.id))) { await go(g, 'guide', f, .5); await look(g, 'guide-' + f); }
  await go(g, 'model', 'cat'); await g.tap('.model .go'); for (let i = 0; i < 4; i++) await g.tap('.nav .go'); await look(g, 'done');
  await go(g, 'model', 'cat'); await g.tap('.look'); await look(g, 'eyes');
  await go(g, 'create'); await look(g, 'create'); await g.fill('#code', 'nonsense'); await g.tap('.open'); await g.waitForTimeout(200); await look(g, 'create-error');
  await go(g, 'create'); await g.tap('.papers button >> nth=0'); await look(g, 'paper'); await g.tap('.paper .go'); await look(g, 'editor'); await g.tap('.ready'); await look(g, 'ready-folds'); await g.locator('.mods button').nth(1).tap(); await look(g, 'ready-one');
}
await Promise.all([models(), rest()]);
console.log(th, seen, 'texts and icons measured;', found.size, 'too weak'); for (const r of [...found.values()].sort((a, b) => a.k - b.k)) console.log(r.k.toFixed(2), 'needs', r.need, '|', r.what, '|', r.where);
if (errs.length) console.log('ERR', errs.join()); await b.close();
