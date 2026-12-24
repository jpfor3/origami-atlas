// Checks that no fold stretches the paper, and that area is kept.
import '../creatures.js';
import { MODELS, FOLDS } from '../folds.js';
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
for (const m of [...MODELS, ...FOLDS]) {
  const s = m.make(); let worst = 0;
  s.steps.forEach((st, i) => { for (const t of [0, .3, .5, .8, 1]) for (const f of s.at(i, t)) f.pts.forEach((p, k) => { const j = (k + 1) % f.pts.length; worst = Math.max(worst, Math.abs(p.distanceTo(f.pts[j]) - Math.hypot(f.poly[k][0] - f.poly[j][0], f.poly[k][1] - f.poly[j][1]))); }); });
  const last = s.steps.at(-1);
  console.log(m.id.padEnd(9), 'steps', s.steps.length, 'faces', last?.faces.length ?? s.still.length, 'area', last ? (last.faces.reduce((a, f) => a + area(f.poly), 0) / area(s.outline)).toFixed(4) : '-', 'stretch', worst.toExponential(1), 'moves/step', s.steps.map(st => st.faces.filter(f => f.ops.length).length).join(','));
}
