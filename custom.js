// Models that people make in the editor: plain data in, a folded Sheet out.
// { v, name, shape, bg, print, stand: [tip, roll], steps: [{ title, text, op }] }
// op: { k: 'fold', a, b, dir, part, back, both, deg } | { k: 'turn' } | { k: 'rotate', deg }
//   | { k: 'many', dir, back, lines: [{ a, b, m }] }  whole folds one after the other; m: the other way than dir
//   | { k: 'collapse', dir }  square base or waterbomb base, depending on how the paper lies
//      end: only the top square of a longer sheet
//      open: true on a fold: it only opens an old fold, the flap goes back into its old layer
//   | { k: 'petal' }  on a square base whose open corners point down | { k: 'fish' }  on a creased square, corner up
//   | { k: 'reverse', a, b, part }  the point left of a -> b turns over between its layers or around them
//   | { k: 'squash', a, b, dir, part }  the point left of a -> b is opened and laid flat over its own fold line
//   | { k: 'tuck', a, b, dir, part }  the piece left of a -> b goes in between two layers, see tuck.js
//   | { k: 'open' }  a flat pocket, point up, opened below and flattened the other way | { k: 'pull' }  the last move of the paper boat
//   | { k: 'box', part: 'sides' | 'top' | 'bottom' }  the walls of a box, see open.js
//   a -> b is the fold line in the flat shape before this step; the paper on its left moves.
//   part picks one of the pieces that can move without tearing (see parts), largest first.
import { Matrix4 } from 'three';
import { Sheet, diamond, rect, V, rotAbout, TABLE } from './folds.js';
import { petal, fish, scaled } from './bases.js';
import { squash, flatten, pull, box as unbox } from './open.js';
import { reverse, seams } from './reverse.js';
import { tuck } from './tuck.js';
export const SHAPES = { diamond: ['Square, corner up', diamond, '15 × 15 cm'], square: ['Square', rect(.72, .72), '15 × 15 cm'], a4: ['A4 sheet', rect(.62, .877), 'A4'],
  strip: ['Strip, 1 to 2', rect(.44, .88), '10 × 20 cm'], triangle: ['Triangle', [[-.84, -.727], [.84, -.727], [0, .728]], '15 cm sides'], hexagon: ['Hexagon', [0, 1, 2, 3, 4, 5].map(i => [.86 * Math.cos(i * Math.PI / 3), .86 * Math.sin(i * Math.PI / 3)]), '15 cm wide'] };
// Four satin metals, then four pale matte papers. Saved models store the position in this list.
export const LOOKS = [['Silver', '#d3d7de', '#f1f1ef', .75], ['Champagne', '#d8bd86', '#f1ede4', .75], ['Rose gold', '#d3a18d', '#f1e4dc', .75], ['Graphite', '#6b6d78', '#d3d5da', .75],
  ['Pearl', '#f2f0eb', '#c3cad3', 0], ['Pale blue', '#c5d6e6', '#f4f5f6', 0], ['Blush', '#eccfd0', '#f8f3f1', 0], ['Sage', '#c9d6c6', '#f4f5f0', 0]]
  .map(([label, paper, back, shine]) => ({ label, paper, back, shine, bg: '#0b0b0d', ink: '#f3f2ef' }));
export const PRINTS = ['plain', 'dots', 'waves', 'hemp', 'image'];
// Optional: paper, back: own colours, shine: metallic or not, image: { src, n, mirror, two, turn }, eyes: [{ p, side, r, kind }]
export const EYES = ['dot', 'round', 'happy', 'sleepy'];
// What the paper of a model looks like: a ready paper, changed by own colours
export function dressOf(data) {
  const L = LOOKS[data.bg];
  return { ...L, paper: data.paper || L.paper, back: data.back || L.back, shine: data.shine === undefined ? L.shine : data.shine ? .75 : 0, pattern: data.print === 'image' ? 'plain' : data.print, image: data.print === 'image' ? data.image : undefined, eyes: data.eyes };
}
export const eyesOf = raw => (Array.isArray(raw) ? raw : []).slice(0, 12).flatMap(e => {
  const v = [e?.p?.[0], e?.p?.[1], e?.r]; if (!v.every(x => typeof x === 'number' && isFinite(x)) || Math.abs(v[0]) > 2 || Math.abs(v[1]) > 2) return [];
  return [{ p: [v[0], v[1]].map(x => Math.round(x * 1e4) / 1e4), side: e.side === -1 ? -1 : 1, r: Math.min(.12, Math.max(.01, v[2])), kind: EYES.includes(e.kind) ? e.kind : 'dot' }];
});
const TOL = 1e-4, EPS = .0022;
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const off = (a, d, p) => (p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0];
export const box = s => { const p = s.cur.flatMap(f => s.pts(f)), x = p.map(q => q.x), y = p.map(q => q.y); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
export const flat = s => s.cur.map(f => ({ poly: f.poly, layer: f.layer, pts: s.pts(f) }));

// Shared piece of two paper edges, or null
function shared(p, q, r, s) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  if (l < TOL || Math.abs(off(p, d, r)) > TOL || Math.abs(off(p, d, s)) > TOL) return null;
  const k = z => (z[0] - p[0]) * d[0] + (z[1] - p[1]) * d[1], lo = Math.max(0, Math.min(k(r), k(s))), hi = Math.min(l, Math.max(k(r), k(s)));
  return hi - lo > TOL * 5 ? [p[0] + d[0] * (lo + hi) / 2, p[1] + d[1] * (lo + hi) / 2] : null;
}
// Do two convex shapes cover the same area anywhere?
function overlap(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < TOL) continue;
    const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l, k = Q => Q.map(v => v.x * nx + v.y * ny), x = k(A), y = k(B);
    if (Math.min(Math.max(...x), Math.max(...y)) - Math.max(Math.min(...x), Math.min(...y)) < 1e-3) return false;
  }
  return true;
}
const same = (A, B) => A.elements.every((v, i) => Math.abs(v - B.elements[i]) < .02);
const pose = f => f.F ? f.M.clone().multiply(f.F) : f.M.clone().multiply(f.M.clone().invert());

// Every piece on the left of a->b that can move: nothing tears, and no other layer is in the way.
export function parts(s, a, b, dir) {
  const before = s.cur, mv = s.split(a, b, null, null), all = s.cur; s.cur = before;
  if (!mv.length) return [];
  const id = new Map(all.map((f, i) => [f, i])), W = all.map(f => s.pts(f)), left = mv.map(f => id.get(f)), isLeft = new Set(left);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const near = all.map(() => []), hinge = new Set(), B = all.map(f => [0, 1].flatMap(k => [Math.min(...f.poly.map(p => p[k])) - TOL, Math.max(...f.poly.map(p => p[k])) + TOL]));
  for (const i of left) all.forEach((g, j) => {
    if (i === j || (isLeft.has(j) && j < i) || B[i][0] > B[j][1] || B[j][0] > B[i][1] || B[i][2] > B[j][3] || B[j][2] > B[i][3]) return;
    const f = all[i];
    f.poly.forEach((p, x) => g.poly.forEach((r, y) => {
      const m = shared(p, f.poly[(x + 1) % f.poly.length], r, g.poly[(y + 1) % g.poly.length]); if (!m) return;
      const w = V(...m).applyMatrix4(f.B || f.M);
      if (Math.abs(off(a, d, [w.x, w.y])) < TOL * 3) { hinge.add(i); if (isLeft.has(j)) hinge.add(j); } else { near[i].push(j); if (isLeft.has(j)) near[j].push(i); }
    }));
  });
  const up = dir === 'valley' ? 1 : -1, found = new Map();
  const consider = set => {
    const key = [...set].sort((x, y) => x - y).join(); if (found.has(key)) return;
    found.set(key, null);
    let ref = null;
    for (const i of set) {
      for (const j of near[i]) if (!set.has(j)) return;                                   // would tear
      for (let j = 0; j < all.length; j++) if (!set.has(j) && (all[j].layer - all[i].layer) * up > 0 && overlap(W[i], W[j])) return;   // blocked
      if (hinge.has(i)) { const T = pose(all[i]); if (ref && !same(ref, T)) return; ref = T; }
    }
    if (!ref) return;                                                                      // the whole sheet, nothing to fold against
    const A = [...set].map(i => area(all[i].poly)), sum = A.reduce((x, y) => x + y, 0);
    const c = [0, 1].map(k => [...set].reduce((x, i, n) => x + A[n] * W[i].reduce((q, v) => q + (k ? v.y : v.x), 0) / W[i].length, 0) / sum);
    found.set(key, { src: new Set([...set].map(i => all[i].src && !before.includes(all[i]) ? all[i].src : all[i])), polys: [...set].map(i => W[i]), on: [...set].map(i => all[i].layer), area: sum, c, ref, layers: new Set([...set].map(i => all[i].layer)).size });
  };
  for (const h of [...new Set(left.map(i => all[i].layer))]) {
    const S = new Set(left.filter(i => (all[i].layer - h) * up >= 0)); consider(S);
    const todo = new Set(S);
    while (todo.size) { const c = new Set(), q = [[...todo][0]]; while (q.length) { const i = q.pop(); if (!todo.delete(i)) continue; c.add(i); q.push(...near[i]); } consider(c); }
  }
  return [...found.values()].filter(Boolean).sort((x, y) => Math.abs(y.area - x.area) > 1e-3 ? y.area - x.area : Math.abs(x.c[0] - y.c[0]) > 1e-3 ? x.c[0] - y.c[0] : x.c[1] - y.c[1]);
}

// How badly does a hand at g hold this piece? 0: g is a corner of every layer there. Paper that runs on around g counts against
// it, and so does an edge below a corner: then a flap lies on that edge, and only the flap is meant. null: the piece is not at g.
export function grip({ polys, on }, g) {
  const turn = new Map();
  polys.forEach((P, k) => {
    const n = P.length, v = P.findIndex(p => Math.hypot(p.x - g[0], p.y - g[1]) < 2e-3); let a = 0;
    if (v >= 0) { const p = P[v], q = P[(v + 1) % n], r = P[(v + n - 1) % n]; a = Math.abs(Math.atan2((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x), (q.x - p.x) * (r.x - p.x) + (q.y - p.y) * (r.y - p.y))); }
    else {
      let c = 0, edge = false; P.forEach((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, x = ((q.x - p.x) * (g[1] - p.y) - (q.y - p.y) * (g[0] - p.x)) / l, y = ((q.x - p.x) * (g[0] - p.x) + (q.y - p.y) * (g[1] - p.y)) / l; if (Math.abs(x) < 2e-3) { if (y > 0 && y < l) edge = true; } else c += Math.sign(x); });
      a = edge ? Math.PI : Math.abs(c) === n ? 2 * Math.PI : 0;
    }
    if (a > .02) turn.set(on[k], (turn.get(on[k]) || 0) + a);
  });
  const A = [...turn.values()], full = A.filter(a => a > 2 * Math.PI - .02).length, half = A.filter(a => Math.abs(a - Math.PI) < .035).length;
  return A.length ? full + (full + half < A.length ? half : 0) : null;
}
// The piece that is held best: [index, how badly], the largest of equals
export function held(s, list, g) {
  const total = s.cur.reduce((n, f) => n + area(f.poly), 0); let best = [-1, Infinity];
  list.forEach((p, i) => { const k = grip(p, g); if (k === null) return; const bad = k + (p.area > total - 1e-3 ? 100 : 0); if (bad < best[1]) best = [i, bad]; });
  return best;
}
// Do two pieces share one layer and one place? Then a fold did not work out.
export function clash(s) { const W = s.cur.map(f => s.pts(f)); return s.cur.some((f, i) => s.cur.some((g, j) => j > i && f.layer === g.layer && overlap(W[i], W[j]))); }
// Where g lands when the flap it belongs to is folded open again: [place, line]
function homes(s, g) {
  if (s.standing) return [];
  const W = s.cur.map(f => s.pts(f)), at = new Set(s.cur.filter((f, i) => W[i].some(p => Math.hypot(p.x - g[0], p.y - g[1]) < 2e-3)).map(f => f.layer)), out = [];
  for (const { i, j, p, q } of seams(s.cur)) {
    if (!at.has(s.cur[i].layer) && !at.has(s.cur[j].layer)) continue;
    const l = Math.hypot(q.x - p.x, q.y - p.y), d = [(q.x - p.x) / l, (q.y - p.y) / l], far = P => P.reduce((m, v) => { const k = off([p.x, p.y], d, [v.x, v.y]); return Math.abs(k) > Math.abs(m) ? k : m; }, 0);
    if (far(W[i]) * far(W[j]) <= 0) continue;                                              // only creased here, not folded
    const k = off([p.x, p.y], d, g), t = [g[0] - 2 * k * d[1], g[1] + 2 * k * d[0]]; if (Math.abs(k) < .02 || out.some(o => Math.hypot(o[0] - t[0], o[1] - t[1]) < 4e-3)) continue;
    const L = line(g, t); if (['valley', 'mountain'].some(w => { const list = parts(s, L.a, L.b, w), [n, bad] = held(s, list, g); return n >= 0 && bad < 100 && list[n].polys.every(P => P.every(v => (L.b[0] - L.a[0]) * (v.y - L.a[1]) - (L.b[1] - L.a[1]) * (v.x - L.a[0]) > -2e-3)); })) out.push(t);
  }
  return out;
}
// Does this fold only open an old one? Then its layers go back between the ones they came from: the sum of old and new layer, else null.
export function unfolds(s, op) {
  if (s.standing || op.k !== 'fold' || op.both || op.back || (op.deg ?? 180) < 180) return null;
  const part = parts(s, op.a, op.b, op.dir)[op.part || 0]; if (!part) return null;
  const l = Math.hypot(op.b[0] - op.a[0], op.b[1] - op.a[1]), d = [(op.b[0] - op.a[0]) / l, (op.b[1] - op.a[1]) / l], W = s.cur.map(f => s.pts(f)), src = s.cur.map(f => part.src.has(f));
  if (W.some((P, i) => src[i] && P.some(v => off(op.a, d, [v.x, v.y]) > 2e-3))) return null;      // the line cuts the flap
  let sum = null;
  for (const { i, j, p, q } of seams(s.cur)) if (src[i] !== src[j]) {
    if ([p, q].some(v => Math.abs(off(op.a, d, [v.x, v.y])) > 2e-3)) return null;
    const rest = W[src[i] ? j : i]; if (rest.some(v => off(op.a, d, [v.x, v.y]) > 2e-3)) return null;         // folds on instead of open
    const k = s.cur[i].layer + s.cur[j].layer; if (sum !== null && k !== sum) return null; sum = k;
  }
  if (sum === null) return null;
  const up = op.dir === 'valley' ? 1 : -1, mir = v => { const k = off(op.a, d, [v.x, v.y]); return { x: v.x - 2 * k * d[1], y: v.y + 2 * k * d[0] }; };
  for (let i = 0; i < W.length; i++) if (src[i]) { const M = W[i].map(mir); for (let j = 0; j < W.length; j++) if (!src[j] && overlap(M, W[j]) && (sum - s.cur[i].layer - s.cur[j].layer) * up <= 0) return null; }
  return sum;
}
const flip = (s, p) => { const b = box(s); return [b.x0 + b.x1 - p[0], p[1]]; };
// The same fold on the other side, or null when there is none
export function twin(s, op, part) {
  const a = flip(s, op.b), b = flip(s, op.a), c = flip(s, part.c);
  return { a, b, find: list => list.findIndex(q => Math.abs(q.area - part.area) < 2e-3 && Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < 4e-3) };
}
const isMid = (s, op) => { const b = box(s), x = (b.x0 + b.x1) / 2; return Math.abs(op.a[0] - x) < 2e-3 && Math.abs(op.b[0] - x) < 2e-3; };
// Would the other side only repeat the same crease?
export function lone(s, op, list) {
  const part = list[op.part || 0]; if (!part) return false;
  return isMid(s, op) || (Math.abs(op.a[1] - op.b[1]) < 2e-3 && twin(s, op, part).find(list) === (op.part || 0));
}

function move(s, op, part, t, deg) {
  const pick = f => part.src.has(f);
  if (!s.standing) return s.fold(op.a, op.b, op.dir, { pick, t, back: !!op.back, ...(op.open ? { sum: unfolds(s, op) ?? undefined } : {}) });
  const fs = s.split(op.a, op.b, pick, op.dir), w = fs.flatMap(f => s.pts(f)), up = op.dir === 'valley';
  // the hinge lies on the outer face of the layers that move, so front and back wings turn alike
  const zs = w.map(v => v.z), h = up ? Math.max(...zs) : Math.min(...zs), p = V(...op.a, h).applyMatrix4(part.ref), q = V(...op.b, h).applyMatrix4(part.ref);
  const l = Math.hypot(op.b[0] - op.a[0], op.b[1] - op.a[1]), d = [(op.b[0] - op.a[0]) / l, (op.b[1] - op.a[1]) / l];
  const on = w.filter(v => Math.abs(off(op.a, d, [v.x, v.y])) < 1e-3).map(v => (v.x - op.a[0]) * d[0] + (v.y - op.a[1]) * d[1]);
  const at = k => V(op.a[0] + d[0] * k, op.a[1] + d[1] * k, .008).applyMatrix4(part.ref);
  s.marks.push({ kind: op.dir, a: at(Math.min(...on)), b: at(Math.max(...on)), t0: t[0], t1: t[1] });
  s.rotate(fs, p, q.sub(p).normalize(), (op.dir === 'valley' ? 1 : -1) * deg * Math.PI / 180, t[0], t[1]);
}
function many(s, op) {
  const n = op.lines.length;
  op.lines.forEach(({ a, b, m }, i) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = s.cur.flatMap(f => s.pts(f).map(p => off(a, d, [p.x, p.y])));
    if (!(l > TOL) || Math.min(...k) > -.01 || Math.max(...k) < .01) throw Error('This fold misses the paper.');
    s.fold(a, b, (op.dir === 'valley') !== !!m ? 'valley' : 'mountain', { t: [i / n, (i + 1) / n], back: !!op.back });
  });
}
// The bottom quarter stays on the table, the top quarter comes over it, the sides fold in half between them.
// Every piece stays rigid all the way: when the quarters lean by p, the side creases lean by 2 atan(sin p).
export function collapse(s, op) {
  const L0 = s.cur[0].layer, up = op.dir === 'valley' ? 1 : -1, b = box(s), c = [(b.x0 + b.x1) / 2, op.end ? b.y1 - (b.x1 - b.x0) / 2 : (b.y0 + b.y1) / 2], z = s.pts(s.cur[0])[0].z, foot = op.end ? b.y1 - (b.x1 - b.x0) : -9, other = up > 0 ? 'mountain' : 'valley';
  if (s.cur.some(f => f.layer !== L0)) throw Error('This needs a sheet without folds.');
  const mid = f => { const p = s.pts(f); return [0, 1].map(k => p.reduce((n, v) => n + (k ? v.y : v.x), 0) / p.length - c[k]); };
  if (op.end) { if (foot < b.y0 + .01) throw Error('This needs a longer sheet.'); s.split([b.x0, foot], [b.x1, foot], null, op.dir); }
  const own = f => mid(f)[1] + c[1] > foot;
  s.split([c[0] - 1, c[1] - 1], [c[0] + 1, c[1] + 1], own, op.dir); s.split([c[0] + 1, c[1] - 1], [c[0] - 1, c[1] + 1], own, op.dir);
  s.split([c[0] + 1, c[1]], [c[0] - 1, c[1]], f => { if (!own(f)) return false; const [x, y] = mid(f); return Math.abs(x) > Math.abs(y); }, other);
  const R = Math.SQRT1_2, to = new Matrix4().makeTranslation(-c[0], -c[1], -z), home = new Matrix4().makeTranslation(c[0], c[1], z);
  const basis = (x, r) => { const y = r.clone().addScaledVector(x, -r.dot(x)).normalize(); return new Matrix4().makeBasis(x, y, x.clone().cross(y)); };
  for (const f of s.cur) {
    const [x, y] = mid(f), side = Math.abs(x) > Math.abs(y), h = Math.sign(x), v = Math.sign(y), lay = side ? (v < 0 ? 1 : 2) : v < 0 ? 0 : 3;
    if (!lay || !own(f)) continue;
    const fn = k => {
      const p = k * Math.PI / 2, q = 2 * Math.atan(Math.sin(p)), lean = new Matrix4().makeRotationX(up * p), M = side
        ? lean.multiply(basis(V(h * Math.cos(q), 0, up * Math.sin(q)), V(h * R, v * R * Math.cos(p), up * R * Math.sin(p)))).multiply(basis(V(h, 0, 0), V(h * R, v * R, 0)).transpose())
        : new Matrix4().makeRotationX(up * 2 * p);
      return new Matrix4().makeTranslation(0, 0, up * lay * EPS * k).multiply(home).multiply(M).multiply(to);
    };
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M); f.layer = L0 + up * lay; if (lay % 2) f.up = !f.up;
  }
  const at = (x, y) => V(x, y, z + .006);
  s.marks.push({ kind: other, over: op.dir, a: at(b.x0, c[1]), b: at(b.x1, c[1]), from: at(c[0], b.y1), to: at(c[0], op.end ? foot : b.y0), t0: 0, t1: .02 });
}
// Do all pieces still hang together?
function whole(s, was, limit = .12) {
  const at = new Map(), key = p => p.map(x => Math.round(x * 1e4)).join();
  for (const f of s.cur) s.pts(f, f.M).forEach((p, i) => { const k = key(f.poly[i]), q = at.get(k); if (!q) at.set(k, p); else if (p.distanceTo(q) > limit) throw Error(was); });
}
function big(s, op) {
  if (op.k === 'box') { unbox(s, op.part); return whole(s, 'This fold would tear the paper.'); }
  if (s.standing) throw Error('The paper already stands up.');
  if (op.k === 'reverse') { reverse(s, op.a, op.b, op.part || 0); return whole(s, 'This fold would tear the paper.'); }
  if (op.k === 'tuck') { tuck(s, op.a, op.b, op.part || 0); return whole(s, 'This fold would tear the paper.'); }
  if (op.k === 'squash') { squash(s, op.a, op.b, op.part || 0, op.dir); return whole(s, 'This fold would tear the paper.'); }
  if (op.k === 'open' || op.k === 'pull') { if (op.k === 'open') flatten(s); else pull(s); return whole(s, 'This fold would tear the paper.'); }
  const b = box(s), w = b.x1 - b.x0, h = b.y1 - b.y0, n = new Set(s.cur.map(f => f.layer)).size, x = (b.x0 + b.x1) / 2, no = op.k === 'petal' ? 'A petal fold needs the square base.' : 'This needs a square without folds, corner up.';
  const corner = s.cur.every(f => s.pts(f).every(p => Math.abs(p.x - x) + Math.abs(p.y - (b.y0 + b.y1) / 2) < (op.k === 'petal' ? 9 : w / 2 + TOL)));
  if (!corner || (op.k === 'petal' ? n < 4 : n > 1 || Math.abs(w - h) > TOL || s.outline.length !== 4)) throw Error(no);
  if (op.k === 'petal') s.split([x, b.y0], [x, b.y1], null, 'valley');                  // the flaps bend at the middle
  if (op.k === 'petal') scaled(s, [x, s.petals ? b.y1 - s.petals : b.y1], s.petals ? h - s.petals : h, s => petal(s)); else scaled(s, [x, (b.y0 + b.y1) / 2], w / 2, s => fish(s));
  if (op.k === 'petal' && !s.petals) s.petals = box(s).y1 - b.y1;
  whole(s, no);
}
const BIG = ['tuck', 'reverse', 'petal', 'fish', 'squash', 'open', 'pull', 'box'];
export function run(s, op) {
  if (BIG.includes(op.k)) return big(s, op);
  if (op.k === 'many' || op.k === 'collapse') { if (s.standing) throw Error('The paper already stands up.'); return op.k === 'many' ? many(s, op) : collapse(s, op); }
  if (op.k !== 'fold') {
    if (s.standing) throw Error('The paper already stands up.');
    const b = box(s), l = s.cur.map(f => f.layer), sum = Math.min(...l) + Math.max(...l), z = s.cur.map(f => s.pts(f)[0].z), c = V((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (Math.min(...z) + Math.max(...z)) / 2);
    if (op.k === 'turn') { s.rotate(s.cur, c, V(0, 1, 0), Math.PI, 0, 1); for (const f of s.cur) { f.layer = sum - f.layer; f.up = !f.up; } }
    else s.rotate(s.cur, c, V(0, 0, 1), op.deg * Math.PI / 180, 0, 1);
    return;
  }
  if (op.deg < 180 && !op.back && !s.standing) { s.standing = true; s.freeze(); for (const f of s.cur) f.B = f.M.clone(); }
  const list = parts(s, op.a, op.b, op.dir), part = list[op.part || 0];
  if (!part) throw Error('This fold would tear the paper.');
  const deg = Math.min(op.deg ?? 180, 172), mid = isMid(s, op), other = op.both && twin(s, op, part);
  if (other && mid && !s.standing) throw Error('Both halves cannot be folded flat onto each other.');
  move(s, op, part, other && !mid ? [0, .5] : [0, 1], other && mid ? deg / 2 : deg);
  if (!other) return;
  const o2 = { ...op, a: other.a, b: other.b }, l2 = parts(s, o2.a, o2.b, op.dir), k = other.find(l2);
  if (k < 0) throw Error('There is no matching part on the other side.');
  move(s, o2, l2[k], mid ? [0, 1] : [.5, 1], mid ? deg / 2 : deg);
}
export function build(data) {
  const s = new Sheet(SHAPES[data.shape][1]), n = data.steps.length;
  data.steps.forEach((st, i) => {
    const stands = s.standing || st.op.k === 'box' || st.op.k === 'pull' || (st.op.k === 'fold' && st.op.deg < 180 && !st.op.back), [tip, roll] = data.stand || (st.op.k === 'pull' ? [0, 0] : data.steps.some(x => x.op.k === 'box') ? [-90, 0] : stands ? [90, 0] : [-14, 0]);
    const view = i === n - 1 && !data.open ? { rx: tip, rz: roll, yaw: stands ? -40 : 24, pitch: stands ? 22 : 10 } : stands ? { rx: -90, yaw: -30, pitch: 34 } : TABLE;
    s.step({ title: st.title, text: st.text, fold: ['reverse', 'squash'].includes(st.op.k) ? st.op.k : st.op.dir, view }, s => run(s, st.op));
    if (s.cur.length > 400) throw Error('Too many layers for this app.');
  });
  return s;
}

// Anything from outside (a pasted code, the database) goes through here: only known fields and safe values pass.
export function clean(raw) {
  const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), num = (v, lo, hi) => { if (typeof v !== 'number' || !isFinite(v) || v < lo || v > hi) throw Error('A number is out of range.'); return v; };
  if (!raw || raw.v !== 1 || !Object.hasOwn(SHAPES, raw.shape) || !Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > 60) throw Error('This is not a Crease model.');
  const way = o => o.dir === 'mountain' ? 'mountain' : 'valley', some = l => { if (!Array.isArray(l) || !l.length || l.length > 14) throw Error('This is not a Crease model.'); return l; };
  const pt = p => [num(p?.[0], -9, 9), num(p?.[1], -9, 9)];
  const data = { v: 1, name: text(raw.name, 40) || 'My model', shape: raw.shape, bg: LOOKS[raw.bg] ? +raw.bg : 0, print: PRINTS.includes(raw.print) ? raw.print : 'plain', steps: raw.steps.map(s => {
    const o = s.op || {}, op = o.k === 'turn' ? { k: 'turn' } : o.k === 'rotate' ? { k: 'rotate', deg: num(o.deg, -180, 180) } : ['petal', 'fish', 'open', 'pull'].includes(o.k) ? { k: o.k } : o.k === 'box' ? { k: 'box', part: ['top', 'bottom'].includes(o.part) ? o.part : 'sides' } : o.k === 'squash' || o.k === 'tuck' ? { k: o.k, a: pt(o.a), b: pt(o.b), dir: way(o), part: Math.round(num(o.part ?? 0, 0, 99)) } : o.k === 'reverse' ? { k: 'reverse', a: pt(o.a), b: pt(o.b), part: Math.round(num(o.part ?? 0, 0, 99)) } : o.k === 'collapse' ? { k: 'collapse', dir: way(o), ...(o.end === true ? { end: true } : {}) } : o.k === 'many' ? { k: 'many', dir: way(o), lines: some(o.lines).map(l => ({ a: pt(l?.a), b: pt(l?.b), ...(l.m === true ? { m: true } : {}) })) } : { k: 'fold', a: pt(o.a), b: pt(o.b), dir: way(o), part: Math.round(num(o.part ?? 0, 0, 99)), deg: num(o.deg ?? 180, 5, 180) };
    if (o.back === true && op.lines || op.k === 'fold' && o.back === true) op.back = true; if (o.both === true && op.k === 'fold') op.both = true; if (o.open === true && op.k === 'fold') op.open = true;
    return { title: text(s.title, 60) || 'Fold', text: text(s.text, 300), op };
  }) };
  if (Array.isArray(raw.stand)) data.stand = [num(raw.stand[0], -360, 360), num(raw.stand[1], -360, 360)];
  for (const k of ['paper', 'back']) if (typeof raw[k] === 'string' && /^#[0-9a-f]{6}$/i.test(raw[k])) data[k] = raw[k].toLowerCase();
  if (typeof raw.shine === 'boolean') data.shine = raw.shine;
  if (data.print === 'image') {
    const { src, n, mirror, two, turn } = raw.image || {};
    if (typeof src === 'string' && src.length <= 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(src)) data.image = { src, n: Math.round(num(n ?? 1, 1, 8)), ...(mirror === true ? { mirror: true } : {}), ...(two === true ? { two: true } : {}), ...([1, 2, 3].includes(turn) ? { turn } : {}) }; else data.print = 'plain';
  }
  if (Array.isArray(raw.eyes)) data.eyes = eyesOf(raw.eyes);
  build(data);          // throws when a fold is impossible
  return data;
}
const esc = v => v.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Turn data into the same kind of entry as the built-in models. Its texts are escaped here, once.
export function entry(id, data) {
  const n = data.steps.length;
  const shown = { ...data, steps: data.steps.map(s => ({ ...s, title: esc(s.title), text: esc(s.text) })) };
  return { id, ...dressOf(data), name: esc(data.name), jp: '', level: n <= 5 ? 'Easy' : n <= 10 ? 'Medium' : n <= 14 ? 'Hard' : 'Expert', sheet: SHAPES[data.shape][2], about: '', own: true, data, make: () => build(shown) };
}

const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pipe = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export const toCode = async data => 'CREASE1.' + b64(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
export async function fromCode(code) {
  const m = /CREASE1\.([\w-]+)/.exec(code.replace(/\s+/g, '')); if (!m || m[1].length > 60000) throw Error('No Crease code found. It starts with CREASE1.');
  let raw;
  try { const z = new Blob([Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const got = []; let size = 0; for (;;) { const { done, value } = await z.read(); if (done) break; size += value.length; if (size > 400000) throw 0; got.push(value); }
    raw = JSON.parse(await new Blob(got).text());
  } catch { throw Error('The code is incomplete. Copy it again, from start to end.'); }
  return clean(raw);
}

// Fold lines worth snapping to when the point g is pulled: [target point, line, kind]
export function snaps(s, g) {
  const pts = [], lines = [], add = p => { if (!pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 2e-3)) pts.push(p); };
  const W = s.cur.map(f => s.pts(f).map(v => [v.x, v.y])), b = box(s);
  W.forEach(P => P.forEach(add)); const corners = pts.slice(0, 40);
  W.forEach(P => P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .02) return;
    if (P.length && W.length < 24) add([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    let d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; if (d[0] < -1e-6 || (Math.abs(d[0]) < 1e-6 && d[1] < 0)) d = [-d[0], -d[1]];
    if (!lines.some(L => Math.abs(off(L.p, L.d, p)) < 2e-3 && Math.abs(L.d[0] * d[1] - L.d[1] * d[0]) < 2e-3)) lines.push({ p, d });
  }));
  add([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]);
  const out = [], put = (t, p, d, kind) => { if (Math.hypot(t[0] - g[0], t[1] - g[1]) > .02 && !out.some(o => Math.hypot(o.t[0] - t[0], o.t[1] - t[1]) < 4e-3)) out.push({ t, ...line(g, t), kind }); };
  const mirror = (p, d) => { const k = off(p, d, g); return [g[0] - 2 * k * d[1], g[1] + 2 * k * d[0]]; };
  for (const t of homes(s, g)) put(t, null, null, 'home');
  for (const p of pts) put(p, null, null, 'point');
  for (const L of lines.filter(L => Math.abs(off(L.p, L.d, g)) < 2e-3)) for (const K of lines) {
    const c = L.d[0] * K.d[1] - L.d[1] * K.d[0]; if (Math.abs(c) < 1e-3) continue;
    const k = ((K.p[0] - L.p[0]) * K.d[1] - (K.p[1] - L.p[1]) * K.d[0]) / c, x = [L.p[0] + L.d[0] * k, L.p[1] + L.d[1] * k];
    for (const m of [1, -1]) { const v = [L.d[0] + m * K.d[0], L.d[1] + m * K.d[1]], l = Math.hypot(...v); if (l > 1e-3) put(mirror(x, [v[0] / l, v[1] / l]), 0, 0, 'edge'); }
  }
  corners.forEach((p, i) => corners.slice(i + 1).forEach(q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > .05) put(mirror(p, [(q[0] - p[0]) / l, (q[1] - p[1]) / l]), 0, 0, 'through'); }));
  return out;
}
// The fold line that brings g to t, with g on its left
export function line(g, t) {
  const l = Math.hypot(t[0] - g[0], t[1] - g[1]), d = [(t[1] - g[1]) / l, -(t[0] - g[0]) / l].map(v => -v), m = [(g[0] + t[0]) / 2, (g[1] + t[1]) / 2], r = v => Math.round(v * 1e8) / 1e8;
  const a = m, b = [m[0] + d[0], m[1] + d[1]], left = (b[0] - a[0]) * (g[1] - a[1]) - (b[1] - a[1]) * (g[0] - a[0]) > 0;
  return left ? { a: a.map(r), b: b.map(r) } : { a: b.map(r), b: a.map(r) };
}
