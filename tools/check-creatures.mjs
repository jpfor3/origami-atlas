// The built-in models: is every step rigid and in one piece, also halfway?
import { CREATURES } from '../creatures.js';
import { MODELS } from '../folds.js';
import { CLASSICS } from '../classics.js';
// In the middle of a reverse fold the layers change places, so there the gaps may be a little wider than the stack is thick.
let bad = 0; const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
for (const m of [...CREATURES, ...MODELS, ...CLASSICS]) {
  const s = m.make(); if (!s.steps.length) continue; let stretch = 0, tear = 0, where = '';
  s.steps.forEach((_, i) => { for (const t of [0, .1, .3, .5, .7, .9, 1]) { const F = s.at(i, t); for (const f of F) f.pts.forEach((p, k) => { const j = (k + 1) % f.pts.length; stretch = Math.max(stretch, Math.abs(p.distanceTo(f.pts[j]) - Math.hypot(f.poly[k][0] - f.poly[j][0], f.poly[k][1] - f.poly[j][1]))); });
    for (const f of F) for (const g of F) if (f !== g) f.poly.forEach((p, a) => g.poly.forEach((q, b) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6) { const d = f.pts[a].distanceTo(g.pts[b]); if (d > tear) { tear = d; where = `step ${i + 1} at ${t}`; } } })); } });
  const sum = s.cur.reduce((x, f) => x + area(f.poly), 0) / area(s.outline), ok = stretch < 1e-7 && tear < .085 && Math.abs(sum - 1) < 1e-6; if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', m.name, `stretch ${stretch.toExponential(1)} largest gap ${tear.toFixed(3)} ${where}, faces ${s.cur.length}, area ${sum.toFixed(6)}`);
}
console.log(bad ? 'NOT GOOD' : 'all good');
