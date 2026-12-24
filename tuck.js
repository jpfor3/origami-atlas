// Tucked fold: like a flat fold, but the flap ends between two layers. If they cover it, they open like a book while it turns.
// In a closed pocket the flap slides through the covering paper in the last few layers of the way; real paper bends there.
import { V, rotAbout } from './folds.js';
import { Matrix4 } from 'three';
import { seams, graph, spread } from './reverse.js';
const EPS = .0022, TOL = 1e-3;
// Is the segment p-q (1e-3 of play) inside the face W somewhere?
const cuts = (W, p, q) => { let lo = 0, hi = 1; const n = W.length, A = W.reduce((k, a, i) => { const b = W[(i + 1) % n]; return k + a.x * b.y - b.x * a.y; }, 0) > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const a = W[i], b = W[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 1e-6) continue; const h = z => A * ((b.x - a.x) * (z.y - a.y) - (b.y - a.y) * (z.x - a.x)) / l - TOL, x = h(p), y = h(q); if (x <= 0 && y <= 0) return false; if (x < 0) lo = Math.max(lo, x / (x - y)); if (y < 0) hi = Math.min(hi, x / (x - y)); }
  return (hi - lo) * Math.hypot(q.x - p.x, q.y - p.y) > TOL * 3; };
// Can flat layers lie like this? No layer may pass through a place where two others hang together.
export function sound(W, layer, E) {
  for (const e of E) { const lo = Math.min(layer[e.i], layer[e.j]), hi = Math.max(layer[e.i], layer[e.j]); for (let k = 0; k < W.length; k++) if (layer[k] > lo && layer[k] < hi && cuts(W[k], e.p, e.q)) return false; }
  // two places on the same line: seen from either side, one must not pass through the other
  const ends = (e, d) => { const m = { }; for (const i of [e.i, e.j]) { const v = Math.sign(W[i].reduce((m, p) => { const k = d.x * (p.y - e.p.y) - d.y * (p.x - e.p.x); return Math.abs(k) > Math.abs(m) ? k : m; }, 0)); (m[v] ||= []).push(layer[i]); } return m; };
  const inside = (v, r) => v > Math.min(...r) && v < Math.max(...r);
  for (let x = 0; x < E.length; x++) for (let y = x + 1; y < E.length; y++) {
    const e = E[x], f = E[y], l = Math.hypot(e.q.x - e.p.x, e.q.y - e.p.y), d = V((e.q.x - e.p.x) / l, (e.q.y - e.p.y) / l), o = z => Math.abs(d.x * (z.y - e.p.y) - d.y * (z.x - e.p.x)), k = z => d.x * (z.x - e.p.x) + d.y * (z.y - e.p.y);
    if (!(l > TOL) || o(f.p) > TOL || o(f.q) > TOL || Math.min(l, Math.max(k(f.p), k(f.q))) - Math.max(0, Math.min(k(f.p), k(f.q))) < TOL * 3) continue;
    const A = ends(e, d), B = ends(f, d), Af = A[1]?.length !== 1, Bf = B[1]?.length !== 1;
    if (!Af && !Bf) { if ((A[1][0] - B[1][0]) * (A[-1][0] - B[-1][0]) < 0) return false; continue; }      // both run straight on
    for (const v of [1, -1]) {
      if (A[v]?.length === 2 && B[v]?.length === 2 && inside(B[v][0], A[v]) !== inside(B[v][1], A[v]) && A[v].every(q => !B[v].includes(q))) return false;
      if (A[v]?.length === 2 && B[v]?.length === 1 && inside(B[v][0], A[v])) return false;
      if (B[v]?.length === 2 && A[v]?.length === 1 && inside(A[v][0], B[v])) return false;
    }
  }
  return true;
}
// All flaps left of a -> b with a place between two layers: { src, polys, area, slot, dir }, slot = the layer below the flap
export function tucks(s, a, b) {
  if (s.standing) return [];
  const before = s.cur; s.split(a, b, null, null); const all = s.cur; s.cur = before;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), D = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], side = p => D[0] * (p.y - a[1]) - D[1] * (p.x - a[0]), M = new Matrix4().makeRotationAxis(V(...D), Math.PI);
  const W = all.map(f => s.pts(f)), left = W.map(w => Math.max(...w.map(side)) > TOL), E = seams(all), on = e => Math.abs(side(e.p)) < TOL && Math.abs(side(e.q)) < TOL, near = graph(E, e => !on(e)), out = [], seen = new Set();
  const mir = p => { const k = side(p); return V(p.x + 2 * k * D[1], p.y - 2 * k * D[0]); }, L = all.map(f => f.layer), rank = v => [...new Set(v)].sort((p, q) => p - q);
  const single = [], todo = new Set(all.keys()); while (todo.size) { const c = spread([[...todo][0]], near); for (const i of c) todo.delete(i); if ([...c].every(i => left[i])) single.push(c); }
  const mid = c => Math.min(...[...c].map(i => L[i])); single.sort((p, q) => mid(p) - mid(q));
  for (let x = 0; x < single.length; x++) { const T = new Set(); for (let y = x; y < single.length; y++) { for (const i of single[y]) T.add(i);
    const hinge = E.filter(e => on(e) && T.has(e.i) !== T.has(e.j)); if (!hinge.length || T.size === all.length) continue;
    const key = [...T].sort((p, q) => p - q).join(); if (seen.has(key)) continue; seen.add(key);
    const own = rank([...T].map(i => L[i])), rest = all.map((_, i) => i).filter(i => !T.has(i)), R = rank(rest.map(i => L[i])), W2 = W.map((w, i) => T.has(i) ? w.map(mir) : w), E2 = E.map(e => T.has(e.i) && T.has(e.j) ? { ...e, p: mir(e.p), q: mir(e.q) } : e), hits = i => [...T].some(j => meet(W2[i], W2[j]));
    for (const slot of R.slice(0, -1)) {
      if (!rest.some(i => L[i] <= slot && hits(i)) || !rest.some(i => L[i] > slot && hits(i))) continue;       // that is only on top or behind
      const n = own.length, layer = L.map((v, i) => T.has(i) ? slot + n - own.indexOf(v) : v > slot ? v + n : v);
      if (!sound(W2, layer, E2)) continue;
      const h = hinge[0], from = L[T.has(h.i) ? h.i : h.j], dir = slot >= L[T.has(h.i) ? h.j : h.i] ? 'valley' : 'mountain', A = [...T].reduce((k, i) => k + area(all[i].poly), 0);
      out.push({ src: new Set([...T].map(i => before.includes(all[i]) ? all[i] : all[i].src)), polys: [...T].map(i => W[i]), on: [...T].map(i => L[i]), area: A, slot, dir, own, n });
    } } }
  return out.sort((p, q) => Math.abs(q.area - p.area) > 1e-3 ? q.area - p.area : p.slot - q.slot || p.own[0] - q.own[0]);
}
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const meet = (A, B) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 1e-6) continue; const h = Q => Q.map(v => ((v.x - a.x) * (b.y - a.y) - (v.y - a.y) * (b.x - a.x)) / l), x = h(A), y = h(B); if (Math.min(Math.max(...x), Math.max(...y)) - Math.max(Math.min(...x), Math.min(...y)) < TOL) return false; } return true; };
export function tuck(s, a, b, part = 0) {
  const o = tucks(s, a, b)[part]; if (!o) throw Error('There is no place to tuck this in.');
  const z0 = s.zero(), mv = new Set(s.split(a, b, f => o.src.has(f), o.dir)), d = V(b[0] - a[0], b[1] - a[1]).normalize();
  // the layers above the slot make room; the flap turns around the height half way between its old and its new layer
  for (const f of s.cur) if (!mv.has(f) && f.layer > o.slot) { const dz = o.n * EPS; f.ops.push({ fn: k => new Matrix4().makeTranslation(0, 0, dz * k), t0: 0, t1: 1 }); f.M = new Matrix4().makeTranslation(0, 0, dz).multiply(f.M); f.layer += o.n; }
  const far = [...mv].flatMap(f => s.pts(f)).reduce((m, p) => { const h = p => Math.abs((p.x - a[0]) * d.y - (p.y - a[1]) * d.x); return h(p) > h(m) ? p : m; }).clone(), on = [...mv].flatMap(f => s.pts(f)).filter(p => Math.abs((p.x - a[0]) * d.y - (p.y - a[1]) * d.x) < TOL).map(p => (p.x - a[0]) * d.x + (p.y - a[1]) * d.y);
  const up = o.dir === 'valley' ? 1 : -1, W = new Map(s.cur.map(f => [f, s.pts(f)])), rest = s.cur.filter(f => !mv.has(f)), beyond = rest.filter(f => up > 0 ? f.layer > o.slot : f.layer <= o.slot);
  const covered = beyond.some(f => [...mv].some(g => (f.layer - g.layer) * up > 0 && meet(W.get(f), W.get(g)))); let t = [0, 1];
  if (covered) {
    const E = seams(s.cur), U = new Set(beyond), X = E.filter(e => U.has(s.cur[e.i]) !== U.has(s.cur[e.j])), q = X[0]; if (!q) throw Error('no spine');
    const e = q.q.clone().sub(q.p).setZ(0).normalize(), far = z => (z.x - q.p.x) * e.y - (z.y - q.p.y) * e.x;
    if (!X.every(z => Math.abs(far(z.p)) < TOL && Math.abs(far(z.q)) < TOL)) throw Error('covered by a closed pocket');
    const sd = Math.sign(beyond.flatMap(f => W.get(f)).map(far).reduce((m, v) => Math.abs(v) > Math.abs(m) ? v : m, 0));
    if (beyond.flatMap(f => W.get(f)).some(p => far(p) * sd < -TOL)) throw Error('covered on both sides of the spine');
    s.rotate(beyond, V(q.p.x, q.p.y, z0 + (o.slot + (up > 0 ? o.n : 0) + .5) * EPS), e, -sd * up * Math.PI * .9, 0, 1, true); t = [.25, .75];
  }
  for (const f of mv) {
    const to = o.slot + o.n - o.own.indexOf(f.layer), z = z0 + (to + f.layer) / 2 * EPS;
    s.rotate([f], V(a[0], a[1], z), d, o.dir === 'valley' ? Math.PI : -Math.PI, t[0], t[1]); f.layer = to; f.up = !f.up;
  }
  const top = z0 + (Math.max(...s.cur.map(f => f.layer)) + 3) * EPS, at = k => V(a[0] + d.x * k, a[1] + d.y * k, top);
  s.marks.push({ kind: o.dir, a: at(Math.min(...on)), b: at(Math.max(...on)), from: far, to: far.clone().applyMatrix4(rotAbout(V(a[0], a[1], top), d, Math.PI)), t0: t[0], t1: t[1] });
}
