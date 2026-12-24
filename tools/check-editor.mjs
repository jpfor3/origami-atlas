// Folds real models through the editor's data format and checks them.
import { build, clean, parts, line, snaps, toCode, fromCode, flat, box } from '../custom.js';
let bad = 0; const ok = (n, y, more = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, more); };
const fold = (g, t, o = {}) => ({ title: 't', text: 'x', op: { k: 'fold', ...line(g, t), dir: 'valley', part: 0, deg: 180, ...o } });
const base = (shape, ...steps) => ({ v: 1, name: 'x', shape, bg: 0, print: 'plain', steps });
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const sound = (n, d) => { const s = build(clean(d)); let w = 0, tear = 0; s.steps.forEach((st, i) => { for (const t of [0, .25, .5, .75, 1]) { const F = s.at(i, t); for (const f of F) f.pts.forEach((p, k) => { const j = (k + 1) % f.pts.length; w = Math.max(w, Math.abs(p.distanceTo(f.pts[j]) - Math.hypot(f.poly[k][0] - f.poly[j][0], f.poly[k][1] - f.poly[j][1]))); });
  for (const f of F) for (const g of F) if (f !== g) f.poly.forEach((p, a) => g.poly.forEach((q, b) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6) tear = Math.max(tear, f.pts[a].distanceTo(g.pts[b])); })); } });
  const sum = s.cur.reduce((x, f) => x + area(f.poly), 0) / area(s.outline); ok(n, w < 1e-9 && tear < .06 && Math.abs(sum - 1) < 1e-6, `stretch ${w.toExponential(1)} largest gap ${tear.toFixed(3)} faces ${s.cur.length}`); return s; };
const T = Math.SQRT2 - 1;
sound('triangle', base('diamond', fold([0, -1], [0, 1])));
const cup = sound('cup', base('diamond', fold([0, -1], [0, 1]), fold([-1, 0], [T, 1 - T], { both: true }), fold([0, 1], [0, 1 - 2 * T], { part: 1 })));
sound('kite, both sides', base('diamond', fold([1, 0], [0, 1 - Math.SQRT2], { both: true }), { title: 't', text: '', op: { k: 'turn' } }, fold([-.5858, -.4142], [0, -.5307], { both: true })));
const h = .877, dart = base('a4', fold([.62, h], [0, h - .62], { both: true }), fold([.62, h - .62 * 0 - .62 * 2 + .62], [.62, h - .62], { both: true }));
const roof = build(base('a4', fold([.62, h], [0, h - .62], { both: true })));
ok('roof is symmetric', Math.abs(box(roof).x0 + box(roof).x1) < 1e-6);
sound('dart that stands', base('a4', fold([.62, h], [0, h - .62], { both: true }), fold([.62, 0], [-.62, 0], { dir: 'mountain', deg: 160, both: true }), fold([.62, -.5], [-.4, -.5], { deg: 80, both: true })));
const k = parts(build(base('diamond', fold([0, -1], [0, 1]))), ...Object.values(line([0, 1], [0, .2])), 'valley');
ok('top flap or both layers', k.length === 2 && k[0].area > k[1].area, k.map(x => x.area.toFixed(2)).join());
const inner = parts(build(base('diamond', fold([0, -1], [0, 1]))), ...Object.values(line([0, 1], [0, .2])), 'mountain'); ok('behind: also two choices', inner.length === 2);
let threw = 0; for (const b of [{ v: 1 }, { ...base('diamond', fold([0, -1], [0, 1])), shape: '__proto__' }, base('diamond', fold([0, -1], [0, 1], { part: 7 })), base('diamond', { title: '', text: '', op: { k: 'fold', a: [0, 'x'], b: [1, 1] } })]) try { clean(b); } catch { threw++; } ok('refuses broken data', threw === 4);
const d = clean(base('diamond', fold([0, -1], [0, 1]))), c = await toCode(d); ok('code round trip', JSON.stringify(await fromCode('Hi! ' + c + ' ')) === JSON.stringify(d), c.length + ' characters'); 
let cut = 0; try { await fromCode(c.slice(0, -9)); } catch { cut = 1; } ok('refuses a cut code', cut);
const t0 = performance.now(), sn = snaps(cup, [0, 1 - 2 * T]); ok('snap points', sn.length > 10, sn.length + ' in ' + (performance.now() - t0).toFixed(0) + ' ms');
const kite = snaps(build(base('diamond', fold([-1, 0], [1, 0], { back: true }))), [1, 0]).find(o => Math.hypot(o.t[0], o.t[1] - (1 - Math.SQRT2)) < 1e-3); ok('edge-to-middle snap', !!kite, kite?.kind);
// random folding: whatever parts() offers must never tear
let rnd = 7, r = () => (rnd = rnd * 16807 % 2147483647) / 2147483647, runs = 0, worst = 0, slow = 0;
for (let n = 0; n < 60; n++) { const D = base(['diamond', 'square', 'a4'][n % 3]); for (let i = 0; i < 5; i++) { const s = build(D), W = flat(s), f = W[Math.floor(r() * W.length)], v = f.pts[Math.floor(r() * f.pts.length)], b = box(s), t = [b.x0 + (b.x1 - b.x0) * r(), b.y0 + (b.y1 - b.y0) * r()], g = [v.x, v.y]; if (Math.hypot(g[0] - t[0], g[1] - t[1]) < .1) continue;
  const dir = r() < .5 ? 'valley' : 'mountain', q = parts(s, ...Object.values(line(g, t)), dir); if (!q.length) continue; D.steps.push(fold(g, t, { dir, part: Math.floor(r() * q.length), deg: i > 3 ? 90 : 180 })); }
  const a = performance.now(), s = build(D); slow = Math.max(slow, performance.now() - a); s.steps.forEach((_, i) => { for (const t of [.5, 1]) { const F = s.at(i, t); for (const f of F) for (const g of F) if (f !== g) f.poly.forEach((p, x) => g.poly.forEach((z, y) => { if (Math.hypot(p[0] - z[0], p[1] - z[1]) < 1e-6) worst = Math.max(worst, f.pts[x].distanceTo(g.pts[y])); })); } }); runs++; }
ok('60 random models never tear', worst < .15, `largest gap ${worst.toFixed(3)}, slowest build ${slow.toFixed(0)} ms`);
console.log(bad ? bad + ' FAILED' : 'all good');
