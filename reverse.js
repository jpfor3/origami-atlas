// Reverse fold: a point made of two halves that hang together along an edge (the spine) is turned over between
// its own layers, or around them. Which of the two follows from the fold line: a line that leans towards the point
// takes it inside, one that leans away takes it around.
//   How it moves, exactly: both halves open like a book around the spine until they lie in one plane. There the point can
//   turn over at its creases; then the book closes again. Open by any angle, the turned point is the mirror image
//   of the straight one, in the plane that holds both creases.
import { Matrix4 } from 'three';
import { V } from './folds.js';
const TOL = 1e-4, EPS = .0022, dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// Every place where two pieces hang together: [i, j, p, q], p and q being the ends on the folded paper
export function seams(all) {
  const out = [], P = all.map(f => f.poly), B = P.map(p => [0, 1].flatMap(k => [Math.min(...p.map(q => q[k])) - TOL, Math.max(...p.map(q => q[k])) + TOL]));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    if (B[i][0] > B[j][1] || B[j][0] > B[i][1] || B[i][2] > B[j][3] || B[j][2] > B[i][3]) continue;
    P[i].forEach((p, x) => { const q = P[i][(x + 1) % P[i].length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < TOL) return; const d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      P[j].forEach((r, y) => { const e = P[j][(y + 1) % P[j].length], far = z => Math.abs((z[0] - p[0]) * d[1] - (z[1] - p[1]) * d[0]); if (far(r) > TOL || far(e) > TOL) return;
        const k = z => (z[0] - p[0]) * d[0] + (z[1] - p[1]) * d[1], lo = Math.max(0, Math.min(k(r), k(e))), hi = Math.min(l, Math.max(k(r), k(e))); if (hi - lo < TOL * 5) return;
        const at = k => V(p[0] + d[0] * k, p[1] + d[1] * k).applyMatrix4(all[i].M); out.push({ i, j, p: at(lo), q: at(hi), paper: [[p[0] + d[0] * lo, p[1] + d[1] * lo], [p[0] + d[0] * hi, p[1] + d[1] * hi]] }); }); });
  }
  return out;
}
const overlap = (A, B) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = dist(a, b); if (l < TOL) continue; const n = [(b.y - a.y) / l, (a.x - b.x) / l], k = Q => Q.map(v => v.x * n[0] + v.y * n[1]), x = k(A), y = k(B); if (Math.min(Math.max(...x), Math.max(...y)) - Math.max(Math.min(...x), Math.min(...y)) < 1e-3) return false; } return true; };
export const spread = (start, next) => { const got = new Set(start), q = [...start]; while (q.length) for (const j of next.get(q.pop()) || []) if (!got.has(j)) { got.add(j); q.push(j); } return got; };
export const graph = (L, use) => { const m = new Map(); for (const e of L) if (use(e)) for (const [a, b] of [[e.i, e.j], [e.j, e.i]]) (m.get(a) || m.set(a, []).get(a)).push(b); return m; };

// All points left of a -> b that can be reversed, largest first
export function points(s, a, b) {
  if (s.standing) return [];
  const before = s.cur; s.split(a, b, null, null); const all = s.cur; s.cur = before;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), D = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], side = p => D[0] * (p.y - a[1]) - D[1] * (p.x - a[0]);
  const W = all.map(f => s.pts(f)), left = W.map(w => Math.max(...w.map(side)) > 1e-3), E = seams(all), inner = graph(E, e => left[e.i] && left[e.j] && Math.max(side(e.p), side(e.q)) > 1e-3), out = [], seen = new Set();
  for (const e of E) {
    if (!left[e.i] || !left[e.j]) continue;
    const [P, Q] = Math.abs(side(e.p)) < 1e-3 ? [e.p, e.q] : [e.q, e.p]; if (Math.abs(side(P)) > 1e-3 || side(Q) < .01) continue;
    const u = [(Q.x - P.x) / dist(P, Q), (Q.y - P.y) / dist(P, Q)], x = p => (p.x - P.x) * u[1] - (p.y - P.y) * u[0], hx = i => W[i].reduce((m, p) => Math.abs(x(p)) > Math.abs(m) ? x(p) : m, 0);
    if (hx(e.i) * hx(e.j) <= 0) continue;                                         // not folded here, only creased
    const way = Math.sign(hx(e.i)), on = z => Math.abs(x(z.p)) < 1e-3 && Math.abs(x(z.q)) < 1e-3;
    const alike = E.filter(z => left[z.i] && left[z.j] && on(z) && Math.max(side(z.p), side(z.q)) > 1e-3 && hx(z.i) * hx(z.j) > 0 && hx(z.i) * way > 0);
    for (const start of [[e.i], alike.flatMap(z => [z.i, z.j])]) {
      const tip = spread(start, inner), key = [...tip].sort((x, y) => x - y).join(), spot = key + [P.x, P.y, ...u].map(v => v.toFixed(2)).join(); if (seen.has(spot)) continue; seen.add(spot);
      if ([...tip].some(i => W[i].some(p => side(p) > -1e-3 && x(p) * way < -1e-3))) continue;            // the spine must be the edge of the point
      // Cut the point open along the spine. It must fall into an upper and a lower half; more than one folded edge can lie there.
      const cut = graph(E, z => tip.has(z.i) && tip.has(z.j) && !on(z) && Math.max(side(z.p), side(z.q)) > 1e-3), lay = c => [...c].map(i => all[i].layer), bits = [], todo = new Set(tip);
      while (todo.size) { const c = spread([[...todo][0]], cut); for (const i of c) todo.delete(i); bits.push([Math.min(...lay(c)), Math.max(...lay(c)), c]); }
      const bit = i => bits.find(b => b[2].has(i)), halves = alike.filter(z => tip.has(z.i)).flatMap(z => {
        const [p, q] = [bit(z.i), bit(z.j)].sort((m, n) => n[1] - m[1]), g = p[0] - .5; if (p === q || q[1] > g || bits.some(b => b[0] < g && b[1] > g)) return [];
        const A = new Set(), B = new Set(); for (const b of bits) for (const i of b[2]) (b[0] > g ? A : B).add(i); return [{ g, A, B, even: Math.abs(A.size - B.size) }];
      }).sort((p, q) => p.even - q.even)[0];
      if (!halves) continue; const { g, A, B } = halves;
      const c = D[0] * u[1] - D[1] * u[0] > 0 === way > 0 ? D : [-D[0], -D[1]];     // the crease, on the side of the halves
      const lean = c[0] * u[0] + c[1] * u[1], straight = Math.abs(lean) < 1e-4; if (Math.abs(lean) < .02 && !straight) continue;
      const rest = all.map((_, i) => i).filter(i => !tip.has(i)), hit = (i, T) => [...T].some(j => overlap(W[i], W[j]));
      const lo = Math.min(...[...tip].map(i => all[i].layer)), hi = Math.max(...[...tip].map(i => all[i].layer));
      if (rest.some(i => left[i] && all[i].layer > lo && all[i].layer < hi && hit(i, tip))) continue;                    // something else is in between
      for (const inside of straight ? [true, false] : [lean > 0]) {                      // straight across it can go either way
      if (!inside && rest.some(i => (all[i].layer > g ? all[i].layer > hi && hit(i, A) : all[i].layer < lo && hit(i, B)))) continue;   // the point is covered
      const size = [...tip].reduce((n, i) => n + Math.abs(W[i].reduce((k, p, m) => { const q = W[i][(m + 1) % W[i].length]; return k + p.x * q.y - q.x * p.y; }, 0)) / 2, 0);
      out.push({ key: key + (straight ? inside : ''), straight, src: new Set([...tip].map(i => before.includes(all[i]) ? all[i] : all[i].src)), P, u, way, c, inside, g, size, polys: [...tip].map(i => W[i]), upper: new Set([...A].map(i => all[i].layer)), lower: new Set([...B].map(i => all[i].layer)) });
      }
    }
  }
  // The same point may have more than one spine. The one that parts it into even halves is the natural one.
  const even = o => Math.abs(o.upper.size - o.lower.size), best = new Map(); for (const o of out) if (!best.has(o.key) || even(o) < even(best.get(o.key))) best.set(o.key, o);
  // Saved models count in this order, so the straight ones, which came later, go last.
  return [...best.values()].sort((x, y) => !!x.straight - !!y.straight || (Math.abs(y.size - x.size) > 1e-3 ? y.size - x.size : x.P.x - y.P.x));
}
// A crease that now bends the other way, in the crease pattern
function turnCreases(s, list) {
  for (const [p, q] of list) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], k = z => (z[0] - p[0]) * d[0] + (z[1] - p[1]) * d[1], off = z => Math.abs((z[0] - p[0]) * d[1] - (z[1] - p[1]) * d[0]), at = x => [p[0] + d[0] * x, p[1] + d[1] * x];
    const mine = s.creases.filter(c => off(c.a) < 1e-3 && off(c.b) < 1e-3 && Math.min(k(c.a), k(c.b)) < l - 1e-3 && Math.max(k(c.a), k(c.b)) > 1e-3); if (!mine.length) continue;
    s.creases = s.creases.filter(c => !mine.includes(c));
    for (const c of mine) { const lo = Math.min(k(c.a), k(c.b)), hi = Math.max(k(c.a), k(c.b)); if (lo < -1e-3) s.creases.push({ ...c, a: at(lo), b: at(0) }); if (hi > l + 1e-3) s.creases.push({ ...c, a: at(l), b: at(hi) }); }
    s.creases.push({ a: p, b: q, valley: !mine.at(-1).valley });
  }
}
export function reverse(s, a, b, part = 0) {
  const o = points(s, a, b)[part]; if (!o) throw Error('There is no point to reverse here.');
  const { P, u, way, c, inside, g, straight } = o, low = f => f.layer < g, src = o.src;
  const tipSet = new Set([...s.split(a, b, f => src.has(f) && !low(f), inside ? 'mountain' : 'valley'), ...s.split(a, b, f => src.has(f) && low(f), inside ? 'valley' : 'mountain')]);
  const E = seams(s.cur), x = p => (p.x - P.x) * u[1] - (p.y - P.y) * u[0], on = e => Math.abs(x(e.p)) < 1e-3 && Math.abs(x(e.q)) < 1e-3, tip = s.cur.map(f => tipSet.has(f)), body = graph(E, e => !on(e));
  turnCreases(s, E.filter(e => on(e) && tip[e.i] && tip[e.j]).map(e => e.paper));
  const all = s.cur.map((_, i) => i), up = spread(all.filter(i => tip[i] && !low(s.cur[i])), body), down = spread(all.filter(i => tip[i] && low(s.cur[i])), body), free = ![...up].some(i => down.has(i));
  // new order of the layers: the point keeps its halves apart, and like in every fold its layers change their order
  const rank = v => [...new Set(v)].sort((p, q) => p - q), hiT = rank(all.filter(i => tip[i] && !low(s.cur[i])).map(i => s.cur[i].layer)), loT = rank(all.filter(i => tip[i] && low(s.cur[i])).map(i => s.cur[i].layer)), L = s.cur.map(f => f.layer), base = Math.floor(g), n = hiT.length + loT.length, top = Math.max(...L), bot = Math.min(...L);
  const next = (f, t) => !t ? f.layer + (inside && f.layer > g ? n : 0) : low(f) ? (inside ? base : bot - 1 - loT.length) + loT.length - loT.indexOf(f.layer) : (inside ? base + loT.length : top) + hiT.length - hiT.indexOf(f.layer);
  // local axes: y along the spine into the point, x towards the halves, z to the viewer
  const X = [u[1] * way, -u[0] * way], R = new Matrix4().makeBasis(V(X[0], X[1]), V(u[0], u[1]), V(0, 0, 1)), z0 = g * EPS + s.zero(), home = new Matrix4().makeTranslation(P.x, P.y, z0).multiply(R), away = home.clone().invert(), cx = c[0] * X[0] + c[1] * X[1], cy = straight ? 0 : c[0] * u[0] + c[1] * u[1];
  s.cur.forEach((f, i) => {
    const t = tip[i], to = next(f, t), dz = (to - f.layer) * EPS, book = t || (free && (up.has(i) || down.has(i))), h = (t ? !low(f) : up.has(i)) ? -1 : 1; if (!book && !dz) return;
    const fn = k => {
      const lift = new Matrix4().makeTranslation(0, 0, dz * k); if (!book) return lift;
      // Straight across, the open point swings over as one piece while the book lies open, between .35 and .65.
      const pause = straight ? .15 : 0, turned = k >= .5, open = Math.PI / 2 * Math.min(1, (turned ? 1 - k : k) / (.5 - pause)), M = home.clone(), swing = straight && t ? Math.min(1, Math.max(0, (k - .35) / .3)) : 0;
      if (swing > 0 && swing < 1) return lift.multiply(M.multiply(new Matrix4().makeRotationZ((inside ? -1 : 1) * Math.PI * swing)).multiply(new Matrix4().makeRotationY(h * open)).multiply(away));
      if (turned && t && (!straight || swing >= 1)) { const p = cx * Math.cos(open), l = Math.hypot(p, cy), nx = straight ? 0 : -cy / l, ny = straight ? 1 : p / l; M.multiply(new Matrix4().set(1 - 2 * nx * nx, -2 * nx * ny, 0, 0, -2 * nx * ny, 1 - 2 * ny * ny, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); }
      M.multiply(new Matrix4().makeRotationY(h * open));
      if (turned && t && (!straight || swing >= 1)) M.multiply(new Matrix4().makeScale(1, 1, 1 - open * 4 / Math.PI));       // the layers change places while it closes
      return lift.multiply(M.multiply(away));
    };
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M); f.layer = to; if (t) f.up = !f.up;
  });
  const far = o.polys.flat().reduce((m, p) => Math.abs((p.x - P.x) * c[1] - (p.y - P.y) * c[0]) > Math.abs((m.x - P.x) * c[1] - (m.y - P.y) * c[0]) ? p : m), k = (far.x - P.x) * c[1] - (far.y - P.y) * c[0], z = (Math.max(...L) + 3) * EPS;
  const ends = o.polys.flat().filter(p => Math.abs((p.x - P.x) * c[1] - (p.y - P.y) * c[0]) < 1e-3).map(p => (p.x - P.x) * c[0] + (p.y - P.y) * c[1]);
  s.marks.push({ kind: inside ? 'mountain' : 'valley', over: 'valley', a: V(P.x + c[0] * Math.min(...ends), P.y + c[1] * Math.min(...ends), z), b: V(P.x + c[0] * Math.max(...ends), P.y + c[1] * Math.max(...ends), z), from: V(far.x, far.y, z), to: V(far.x - 2 * k * c[1], far.y + 2 * k * c[0], z), t0: 0, t1: .02 });
}
