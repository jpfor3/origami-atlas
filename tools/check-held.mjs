// A pull must move the piece that is held.   node tools/check-held.mjs
import { build, clean, clash, grip, parts, held, line, snaps, flat } from '../custom.js';
import { tucks } from '../tuck.js';
import { points } from '../reverse.js';
import { MODS, steps } from '../mods.js';
let bad = 0; const ok = (n, y, m = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, m); };
const make = (shape, ops) => build({ v: 1, shape, open: true, steps: ops.map(op => ({ op })) }), base = (id, shape = 'square') => { const d = { v: 1, shape, steps: [] }; return build({ ...d, open: true, steps: steps(MODS.find(m => m.id === id), d) }); };
const F = (g, t, x = {}) => ({ k: 'fold', ...line(g, t), dir: 'valley', part: 0, deg: 180, ...x }), turn = { k: 'turn' };
export function grab(s, g, t) { const L = line(g, t); for (const dir of ['valley', 'mountain']) { const l = parts(s, L.a, L.b, dir), [i, bad] = held(s, l, g); if (bad < 1) return { dir, i, ...l[i], n: l.length, L }; } return null; }
const w = .72, flap = F([-w, -w], [.2, .2]);
// the flap of the report: bottom left corner folded in, its tip lies on the sheet
let s = make('square', [flap]), g = grab(s, [.2, .2], [-.1, -.1]); ok('flap tip moves alone', g?.layers === 1 && g.dir === 'valley' && g.area < .2, g && `${g.layers} layer, area ${g.area.toFixed(3)}`);
const home = snaps(s, [.2, .2]).filter(o => o.kind === 'home'); ok('its old place is a target', home.length === 1 && Math.hypot(home[0].t[0] + w, home[0].t[1] + w) < 1e-3, JSON.stringify(home.map(o => o.t)));
g = grab(s, [.2, .2], [-w, -w]); let r = make('square', [flap, { k: 'fold', ...g.L, dir: g.dir, part: g.i, deg: 180, open: true }]); const p = flat(r).flatMap(f => f.pts); ok('unfolds to the whole square', Math.min(...p.map(v => v.x)) < -w + 1e-3 && Math.min(...p.map(v => v.y)) < -w + 1e-3 && new Set(r.cur.map(f => f.layer)).size === 1, 'layers ' + new Set(r.cur.map(f => f.layer)).size);
g = grab(s, [w, w], [0, 0]); ok('the other corner still folds', !!g && g.area > .2);
s = make('square', [flap, turn]); g = grab(s, [-.2, .2], [w, -w]); ok('flap behind moves behind', g?.dir === 'mountain' && g.layers === 1);
s = make('square', [F([-w, 0], [w, 0])]); g = grab(s, [w, w], [.3, .3]); ok('two stacked corners move together', g?.layers === 2);
s = base('blintz'); g = grab(s, [0, 0], [-.5, -.5]); ok('blintz: one flap', g?.layers === 1, g && 'area ' + g.area.toFixed(3));
for (const id of ['square', 'bomb', 'bird', 'kite', 'fish', 'letter', 'nose']) { s = base(id); const L = [...new Set(s.cur.flatMap(f => s.pts(f).map(v => [v.x.toFixed(3), v.y.toFixed(3)].join())))].map(x => x.split(',').map(Number)); const t0 = performance.now(), h = L.reduce((n, q) => n + snaps(s, q).filter(o => o.kind === 'home').length, 0), ms = (performance.now() - t0) / L.length; ok(id, ms < 120, `${L.length} grips, ${h} places to unfold to, ${ms.toFixed(0)} ms per pull`); }
// Fold-ins. Every one has to stay whole all the way, end flat, and leave no two pieces in one place.
const add = (d, op) => ({ ...d, steps: [...d.steps, { op }] }), fold = d => build({ ...d, open: true });
function whole(d, op, name, limit = .06) {
  let s; try { s = fold(add(d, op)); clean({ ...add(d, op), name: 'x' }); } catch (e) { return ok(name, false, e.message); }
  const n = s.steps.length - 1; let gap = 0, jump = 0, was = null, size = 0;
  for (let k = 0; k <= 60; k++) { const F = s.at(n, k / 60), at = new Map(); F.forEach((f, i) => f.pts.forEach((p, j) => { const q = f.poly[j].map(x => Math.round(x * 1e4)).join(), o = at.get(q); if (o) gap = Math.max(gap, o.distanceTo(p)); else at.set(q, p); if (was) jump = Math.max(jump, was[i].pts[j].distanceTo(p)); })); was = F; }
  const now = flat(s), end = s.at(n, 1), same = Math.max(...end.flatMap((f, i) => f.pts.map((p, j) => p.distanceTo(now[i].pts[j]))));
  ok(name, gap < limit && jump < .35 && same < 1e-6 && !clash(s), `gap ${gap.toFixed(3)}, longest hop ${jump.toFixed(2)}${clash(s) ? ', two pieces in one place' : ''}`); return s;
}
const D = (shape, ...ops) => ({ v: 1, shape, steps: ops.map(op => ({ op })) }), tried = {};
const half = D('square', F([0, w], [0, -w])), modsOf = (id, shape = 'square') => { const d = D(shape); return { ...d, steps: steps(MODS.find(m => m.id === id), d) }; };
const cases = { half: [half, [w, -w], [.3, -.3]], letter: [modsOf('letter'), null], cup: [D('diamond', F([0, 1], [0, -1])), [0, -1], [.1, -.4]], envelope: [D('diamond', F([-1, 0], [.1, 0]), F([1, 0], [-.1, 0]), F([0, -1], [0, .1])), [0, 1], [0, -.2]], kite: [modsOf('kite'), null], square: [modsOf('square'), null], bomb: [modsOf('bomb'), null], bird: [modsOf('bird'), null] };
for (const [id, [d, g0, t0]] of Object.entries(cases)) {
  const s = fold(d), G = g0 ? [[g0, t0]] : [...new Set(s.cur.flatMap(f => s.pts(f).map(v => [v.x.toFixed(4), v.y.toFixed(4)].join())))].map(x => x.split(',').map(Number)).map(q => [q, [q[0] * .45 + .03, q[1] * .45 - .02]]);
  for (const [q, to] of G) { const L = line(q, to); tucks(s, L.a, L.b).forEach((o, part) => { const k = grip(o, q); if (k === null || k >= 1) return; const op = { k: 'tuck', ...L, dir: o.dir, part }; try { const n = fold(add(d, op)); if (clash(n)) return; } catch { return; } tried[id] = (tried[id] || 0) + 1; whole(d, op, `${id}: tuck ${q} place ${part + 1}`); }); }
}
ok('tucks found', tried.half && tried.cup && tried.envelope, JSON.stringify(tried));
// A point pulled exactly along its own fold
{ const L = line([w, 0], [.1, 0]), s = fold(half), list = points(s, L.a, L.b).filter(o => o.straight); ok('straight in and around', list.length === 2 && list[0].inside !== list[1].inside, 'found ' + list.length);
  points(s, L.a, L.b).forEach((o, part) => whole(half, { k: 'reverse', ...L, part }, `straight ${o.inside ? 'inside' : 'around'}`)); }
{ const q = modsOf('square'); whole(q, { k: 'petal' }, 'petal on the square base', .09); }
console.log(bad ? 'NOT GOOD' : 'all good'); process.exit(bad ? 1 : 0);
