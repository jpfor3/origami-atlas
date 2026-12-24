// Folds that open the paper: squash fold, open and flatten, pull into a boat, and the walls of a box.
// All of them move rigid pieces only, so what the app shows is what paper can do.
import { Matrix4 } from 'three';
import { V, rotAbout } from './folds.js';
import { points, seams, spread, graph } from './reverse.js';
import { mid, at3 } from './bases.js';
const EPS = .0022, TOL = 1e-3, rad = d => d * Math.PI / 180, area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
// The turn that takes the directions x0, r0 to x, r (both pairs enclose the same angle)
const frame = (x, r) => { const y = r.clone().addScaledVector(x, -r.dot(x)).normalize(), n = x.clone().normalize(); return new Matrix4().makeBasis(n, y, n.clone().cross(y)); };
const carry = (x0, r0, x, r) => frame(x, r).multiply(frame(x0, r0).transpose());
const about = (p, M) => at3(p.x, p.y, p.z).multiply(M).multiply(at3(-p.x, -p.y, -p.z));
const mirror = n => new Matrix4().set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 0, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 0, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, 0, 0, 0, 0, 1);
// Adds a motion that ends in a flat layer: what is missing to the height of that layer is added on the way
function settle(s, f, fn, layer, flip, z0) {
  const end = fn(1).multiply(f.M), at = V(f.poly[0][0], f.poly[0][1]).applyMatrix4(end).z, dz = z0 + layer * EPS - at, go = k => at3(0, 0, dz * k).multiply(fn(k));
  f.ops.push({ fn: go, t0: 0, t1: 1 }); f.M = go(1).multiply(f.M); f.layer = layer; if (flip) f.up = !f.up;
}
const lineOf = (p, d) => q => Math.abs((q.x - p.x) * d[1] - (q.y - p.y) * d[0]) < TOL;

// Squash fold. The point is the one a reverse fold would turn (its two halves A above and B below hang together at the
// spine u). The spine comes down onto the line k, which lies as far behind the fold line as the spine is in front of it:
// the near part of one half swings over k, and the point opens and follows as the mirror image in both creases.
function plan(s, o, dir) {
  const { P, u, c } = o, k = 2 * (c[0] * u[0] + c[1] * u[1]), K = [k * c[0] - u[0], k * c[1] - u[1]], top = dir !== 'mountain', over = f => top ? f.layer > o.g : f.layer < o.g;
  if (!o.inside || Math.abs(K[0] * u[1] - K[1] * u[0]) < .05) return null;
  const before = s.cur, a = [P.x, P.y], tip0 = s.split(o.a, o.b, f => o.src.has(f), null), tipS = new Set(tip0);
  s.split(a, [a[0] + K[0], a[1] + K[1]], f => over(f) && !tipS.has(f), null);
  const all = s.cur; s.cur = before; const isTip = all.map(f => tipS.has(f)), E = seams(all), onK = lineOf(P, K), onC = lineOf(P, c), E1 = E.filter(e => !(onK(e.p) && onK(e.q)));
  const start = E.flatMap(e => onC(e.p) && onC(e.q) && isTip[e.i] !== isTip[e.j] ? [isTip[e.i] ? e.j : e.i] : []).filter(i => over(all[i]));
  if (!start.length) return null;
  const near = spread(start, graph(E1, e => !isTip[e.i] && !isTip[e.j]));
  if (all.every((_, i) => near.has(i) || isTip[i])) return null;                        // nothing would stay on the table
  if ([...near].some(i => !over(all[i]))) return null;                                  // it holds on to the half that stays
  const ls = [...near].map(i => all[i].layer), lo = Math.min(...ls), hi = Math.max(...ls);
  const W = all.map(f => s.pts(f)), hits = (i, j) => { for (const Q of [W[i], W[j]]) for (let n = 0; n < Q.length; n++) { const p = Q[n], q = Q[(n + 1) % Q.length], nx = q.y - p.y, ny = p.x - q.x, l = Math.hypot(nx, ny); if (l < 1e-6) continue; const h = R => R.map(v => (v.x * nx + v.y * ny) / l), x = h(W[i]), y = h(W[j]); if (Math.min(Math.max(...x), Math.max(...y)) - Math.max(Math.min(...x), Math.min(...y)) < TOL) return false; } return true; };
  if (all.some((f, j) => !near.has(j) && !isTip[j] && [...near].some(i => (top ? f.layer > all[i].layer : f.layer < all[i].layer) && hits(i, j)))) return null;   // covered
  return { all, isTip, near, over, K, lo, hi, top, E, onK };
}
export function squashes(s, a, b, dir = 'valley') { return points(s, a, b).map(o => ({ ...o, a, b })).filter(o => plan(s, o, dir)); }
export function squash(s, a, b, part = 0, dir = 'valley') {
  const o = squashes(s, a, b, dir)[part], z0 = s.zero(); if (!o) throw Error('There is no point to squash here.');
  const { all, isTip, near, over, K, top, E, onK } = plan(s, o, dir), { P, u, c } = o, sg = top ? 1 : -1; s.cur = all;
  const add = (e, valley) => { if (!s.creases.some(c => { const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); return (d(c.a, e.paper[0]) < TOL && d(c.b, e.paper[1]) < TOL) || (d(c.b, e.paper[0]) < TOL && d(c.a, e.paper[1]) < TOL); })) s.creases.push({ a: e.paper[0], b: e.paper[1], valley }); }, onC = lineOf(P, c);
  for (const e of E) if (isTip[e.i] !== isTip[e.j] && onC(e.p) && onC(e.q) || (near.has(e.i) !== near.has(e.j) && onK(e.p) && onK(e.q))) add(e, all[e.i].up === top);
  const N = [...near].map(i => all[i].layer), rest = all.filter((_, i) => !near.has(i) && !isTip[i]).map(f => sg * f.layer), hi = Math.max(...N.map(l => sg * l)), k2 = Math.max(...rest, -Infinity) + 1 + hi, high = Math.max(...rest, ...N.map(l => k2 - sg * l));
  const tl = up => all.filter((f, i) => isTip[i] && over(f) === up).map(f => sg * f.layer), loA = Math.min(...tl(true)), hiB = Math.max(...tl(false));
  const kd = V(K[0], K[1]), cd = V(c[0], c[1]), axis = V(P.x, P.y, z0 + o.g * EPS), away = V(0, 0, 1);
  const side = Math.sign(K[0] * c[1] - K[1] * c[0]) * sg;                               // which way round is up and over
  const M0 = mirror(V(c[1], -c[0]));
  all.forEach((f, i) => {
    if (!near.has(i) && !isTip[i]) return; const A = over(f);
    const turn = k => new Matrix4().makeRotationAxis(kd, side * Math.PI * k);
    const fn = k => {
      const R = turn(k); if (!isTip[i]) return about(axis, R);
      const c2 = cd.clone().applyMatrix4(R), n = k < 1e-6 ? V(c[1], -c[0]) : cd.clone().cross(c2).normalize(), S = k > 1 - 1e-6 ? mirror(away) : mirror(n);
      return about(axis, S.multiply(A ? R : new Matrix4()).multiply(M0));
    };
    const l = sg * f.layer; settle(s, f, fn, sg * (!isTip[i] ? k2 - l : A ? high + 1 + l - loA : high + 1 + hiB - l), near.has(i) || !A, z0);
  });
  const z = z0 + sg * (high + 3) * EPS, far = o.polys.flat().reduce((m, p) => Math.hypot(p.x - P.x, p.y - P.y) > Math.hypot(m.x - P.x, m.y - P.y) && Math.abs((p.x - P.x) * u[1] - (p.y - P.y) * u[0]) < TOL ? p : m, P), r = Math.hypot(far.x - P.x, far.y - P.y), end = o.polys.flat().filter(p => onC(p)).map(p => (p.x - P.x) * c[0] + (p.y - P.y) * c[1]);
  s.marks.push({ kind: dir, a: V(P.x, P.y, z), b: V(P.x + c[0] * Math.max(...end), P.y + c[1] * Math.max(...end), z), from: V(far.x, far.y, z), to: V(P.x + K[0] * r, P.y + K[1] * r, z), t0: 0, t1: .02 });
}

const bounds = s => { const p = s.cur.flatMap(f => s.pts(f)), x = p.map(q => q.x), y = p.map(q => q.y); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
const NOPE = 'This needs a flat pocket with its point up and its opening down.';
// Open a pocket at the bottom, bring left and right together and lay it flat the other way (hat to square, triangle to square).
// Front, back and both sides are four equal walls around the point; when front and back lean out by p, the sides lean by q.
export function flatten(s) {
  const b = bounds(s), x0 = (b.x0 + b.x1) / 2, P = V(x0, b.y1), z0 = s.zero(), before = s.cur; s.split([x0, b.y0 - 1], [x0, b.y1 + 1], null, null); const all = s.cur; s.cur = before;
  if (!all.some(f => s.pts(f).some(p => Math.hypot(p.x - P.x, p.y - P.y) < TOL))) throw Error(NOPE);
  const E = seams(all), layers = [...new Set(all.map(f => f.layer))].sort((p, q) => p - q), W = all.map(f => s.pts(f)); let best = null;
  const lean = p => Math.atan2(Math.abs(p.x - x0), P.y - p.y), widest = Math.max(...W.flat().filter(p => Math.hypot(p.x - P.x, p.y - P.y) > TOL).map(lean));
  for (let i = 1; i < layers.length; i++) {
    const g = (layers[i - 1] + layers[i]) / 2, cross = E.filter(e => all[e.i].layer > g !== all[e.j].layer > g); if (!cross.length) continue;
    const ends = cross.flatMap(e => [e.p, e.q].filter(p => Math.hypot(p.x - P.x, p.y - P.y) > TOL)); if (!ends.every(p => Math.abs(lean(p) - widest) < TOL) || ![1, -1].every(h => ends.some(p => (p.x - x0) * h > TOL))) continue;
    const sum = l => all.filter(f => f.layer === l).reduce((n, f) => n + area(f.poly), 0), score = Math.min(sum(layers[i]), sum(layers[i - 1])) - Math.abs(i - layers.length / 2) * 1e-4; if (!best || score > best.score) best = { g, score };
  }
  if (!best || widest > Math.PI / 2 - .05) throw Error(NOPE);
  const { g } = best, al = widest, line = [[x0, b.y0 - 1], [x0, b.y1 + 1]]; s.split(...line, f => f.layer > g, 'mountain'); s.split(...line, f => f.layer < g, 'valley');
  const pv = V(x0, b.y1, z0 + g * EPS), dn = V(0, -1);
  for (const f of s.cur) {
    const h = Math.sign(mid(s, f).x - x0), v = f.layer > g ? 1 : -1, r0 = V(h * Math.sin(al), -Math.cos(al));
    const fn = k => {
      const p = al * Math.sin(k * Math.PI / 2), q = k > 1 - 1e-9 ? 0 : Math.acos(Math.min(1, Math.cos(al) / Math.cos(p)));
      return about(pv, new Matrix4().makeRotationY(-Math.PI / 2 * k).multiply(carry(dn, r0, V(0, -Math.cos(p), v * Math.sin(p)), V(h * Math.sin(q), -Math.cos(q)))));
    };
    const d = Math.abs(f.layer - g); settle(s, f, fn, h > 0 ? Math.ceil(d) : 1 - Math.ceil(d), h * v < 0, z0);
  }
  const z = z0 + (layers.at(-1) + 4) * EPS; s.marks.push({ kind: 'mountain', a: V(x0, b.y1, z), b: V(x0, b.y0, z), from: V(b.x1, b.y1 - (b.x1 - x0) / Math.tan(al), z), to: V(x0, b.y0, z), t0: 0, t1: .02 });
}

const NOBOAT = 'This needs the small square of the paper boat, with its closed point up.';
// The last move of the paper boat: pull the two loose points apart. The lower half of the square turns up on both
// sides by phi and becomes the hull. While it does, the loose points swing outward by psi: tan(psi) = -cos(phi).
export function pull(s, deg = 130) {
  const b = bounds(s), a = b.y1 - b.y0, x0 = (b.x0 + b.x1) / 2, z0 = s.zero(), y = (b.y0 + b.y1) / 2; if (Math.abs(b.x1 - b.x0 - a) > TOL || !s.cur.every(f => s.pts(f).every(p => Math.abs(p.x - x0) + Math.abs(p.y - y) < a / 2 + TOL))) throw Error(NOBOAT);
  const before = s.cur; s.split([x0, b.y0 - 1], [x0, b.y1 + 1], null, null); const all = s.cur; s.cur = before;
  const E = seams(all), layers = [...new Set(all.map(f => f.layer))].sort((p, q) => p - q), low = p => Math.abs(Math.abs(p.x - x0) - (p.y - b.y0)) < TOL && p.y < y + TOL, upper = p => p.y > y - TOL && Math.abs(Math.abs(p.x - x0) + p.y - b.y1) < TOL;
  // On each side the outermost layers in front and behind are one loose flap: it holds on to the rest only at the lower
  // edge, and its two halves hang together at the upper one.
  const cut = [1, -1].map(h => {
    const own = i => (mid(s, all[i]).x - x0) * h > 0, L = layers.filter(l => all.some((f, i) => own(i) && f.layer === l));
    for (let n = 2; n < L.length; n++) for (let i = 1; i < n; i++) {
      const lo = (L[i - 1] + L[i]) / 2, hi = (L.at(i - n) + L.at(i - n - 1)) / 2; if (lo >= hi) continue;
      const out = i => own(i) && (all[i].layer > hi || all[i].layer < lo), X = E.filter(e => out(e.i) !== out(e.j)), top = e => all[e.i].layer > hi !== all[e.j].layer > hi;
      if (X.length && X.every(e => low(e.p) && low(e.q)) && [1, -1].every(v => X.some(e => { const f = all[out(e.i) ? e.i : e.j]; return (v > 0) === f.layer > hi; })) && E.some(e => out(e.i) && out(e.j) && top(e) && upper(e.p) && upper(e.q))) return { lo, hi };
    }
    throw Error(NOBOAT);
  });
  const cutOf = f => cut[mid(s, f).x > x0 ? 0 : 1], out = f => f.layer > cutOf(f).hi || f.layer < cutOf(f).lo, g = (Math.max(cut[0].lo, cut[1].lo) + Math.min(cut[0].hi, cut[1].hi)) / 2, L = [[x0 + 1, y], [x0 - 1, y]];
  s.split([x0, b.y0 - 1], [x0, b.y1 + 1], null, 'soft');
  s.split(...L, f => !out(f) && f.layer > g, 'valley'); s.split(...L, f => !out(f) && f.layer < g, 'mountain'); s.standing = true; s.freeze(); for (const f of s.cur) f.B = f.M.clone();
  const zm = z0 + g * EPS, phi = rad(deg);
  for (const f of s.cur) {
    const c = mid(s, f), v = f.layer > g ? 1 : -1, h = Math.sign(c.x - x0), away = out(f), still = !away && c.y > y;
    const M = V(x0 + h * a / 2, y, zm), go = k => {
      const w = phi * k; if (still) return new Matrix4(); if (!away) return rotAbout(V(x0, y, zm), V(1, 0, 0), -v * w);
      const F = V(-h * a / 2, -a / 2 * Math.cos(w), v * a / 2 * Math.sin(w)), q = Math.atan(-Math.cos(w)), R = V(h * Math.sin(q), Math.cos(q));
      return about(M, carry(V(-h, -1).normalize(), V(-h, 1).normalize(), F.normalize(), R));
    };
    // the thick stack is pressed together on the way, or the bow would gape
    const fn = k => go(k).multiply(about(V(0, 0, zm), new Matrix4().makeScale(1, 1, 1 - .8 * k)));
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M);
  }
  const z = z0 + (layers.at(-1) + 4) * EPS; for (const h of [1, -1]) s.marks.push({ kind: 'valley', a: V(x0 - a / 2, y, z), b: V(x0 + a / 2, y, z), from: V(x0, b.y1, z), to: V(x0 + h * a, b.y1, z), t0: 0, t1: .02 });
}

const NOBOX = 'This needs a square with its left and right corner folded to the middle.';
// A box from a square, corner up, with the left and right corner folded to the middle. First its two side walls rise,
// then each end: the wall leans up by psi, the corners fold in behind it, and the point goes over the edge to the floor.
export function box(s, part) {
  if (part === 'sides') {
    if (s.standing) throw Error('The paper already stands up.');
    const b = bounds(s), D = (b.y1 - b.y0) / 2, u = D / 4, x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, l = Math.min(...s.cur.map(f => f.layer)), z0 = s.zero() + l * EPS;
    const fits = Math.abs(b.x1 - b.x0 - D) < TOL && new Set(s.cur.map(f => f.layer)).size > 1 && s.cur.every(f => { const c = mid(s, f), at = Math.abs(c.x - x); return s.pts(f).every(p => f.layer === l ? Math.abs(p.x - x) + Math.abs(p.y - y) < D + TOL : Math.abs(p.y - y) < Math.abs(p.x - x) + TOL) && at < 2 * u; }); if (!fits) throw Error(NOBOX);
    s.pack = { x, y, u, l, z: z0 };
    for (const h of [1, -1]) s.split([x + h * u, y - h], [x + h * u, y + h], f => f.layer === l || (mid(s, f).x - x) * h > 0, 'valley');
    for (const v of [1, -1]) { const at = y + v * u, d = v; for (const [w, k] of [[1, 'valley'], [2, 'valley'], [3, 'valley']]) s.split([x + d * 9, y + v * u * w], [x - d * 9, y + v * u * w], f => w === 1 || f.layer === l, k); for (const h of [1, -1]) s.split([x + h * u, at], [x + h * 2 * u, y + v * 2 * u], f => { const c = mid(s, f); return f.layer === l && (c.x - x) * h > u && (c.y - y) * v > u && (c.y - y) * v < 2 * u; }, 'mountain'); }
    s.standing = true; s.freeze(); for (const f of s.cur) f.B = f.M.clone();
    for (const f of s.cur) { const c = mid(s, f), h = Math.sign(c.x - x); if (Math.abs(c.x - x) < u) continue; const o = { p: V(x + h * u, y, z0), d: V(0, 1), angle: -h * Math.PI / 2, t0: 0, t1: 1 }; f.ops.push(o); f.M = rotAbout(o.p, o.d, o.angle).multiply(f.M); }
    for (const h of [1, -1]) s.marks.push({ kind: 'valley', a: V(x + h * u, y - 3 * u, z0 + .008), b: V(x + h * u, y + 3 * u, z0 + .008), t0: h > 0 ? 0 : .02, t1: h > 0 ? .02 : .04 });
    return;
  }
  const B = s.pack, v = part === 'bottom' ? -1 : 1; if (!B || B[part]) throw Error('First the two sides of the box have to stand.'); B[part] = true; const { x, y, u, l, z } = B, spinIt = v < 0 ? about(V(x, y, z), new Matrix4().makeRotationZ(Math.PI)) : new Matrix4();
  const X = V(1, 0, 0), up = V(0, 0, 1), y0 = V(0, 1, 0), diag = V(1, 1).normalize();
  for (const f of s.cur) {
    const c = mid(s, f).applyMatrix4(spinIt), cx = c.x - x, cy = c.y - y, h = cx < 0 ? -1 : 1; if (cy < u) continue;
    const mx = new Matrix4().makeScale(h, 1, 1), ax = Math.abs(cx), wide = ax > u, high = cy > 2 * u, tip = cy > 3 * u, one = wide && !high && ax > cy, inner = f.layer !== l, lay = !wide ? (tip ? 0 : high ? 6 : 0) : high ? 5 : one ? (inner ? 3 : 2) : 1;
    const flat = k => {                                                                 // for the right half of the upper end; the corner of the floor is (0, 0)
      const a = Math.min(1, k * 2), w = Math.max(0, k * 2 - 1), psi = a * Math.PI / 2, e = V(0, Math.cos(psi), Math.sin(psi)); let M;
      if (!wide) M = new Matrix4().makeRotationX(psi);
      else { const m = Math.SQRT1_2 / (1 + Math.sin(psi)), d = up.clone().add(e).multiplyScalar(m).addScaledVector(X, -Math.sqrt(Math.max(0, Math.sin(psi) / (1 + Math.sin(psi))))); M = one ? carry(X, diag, up, d) : carry(y0, diag, e, d); }
      if (high) { const over = rotAbout(V(0, 0, u), X, Math.PI * w); M = over.multiply(M); if (tip) M = M.multiply(rotAbout(V(0, 2 * u, 0), X, -Math.PI / 2 * w)); }
      return at3(0, (high ? w : a) * -lay * EPS, tip ? w * 4 * EPS : 0).multiply(M);
    };
    const to = at3(-u, -u, -z).multiply(mx).multiply(at3(-x, -y, 0)).multiply(spinIt), home = to.clone().invert(), was = f.M.clone().multiply(f.F).invert(), fn = k => home.clone().multiply(flat(k)).multiply(to).multiply(was);
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M);
  }
  s.marks.push({ kind: 'valley', a: V(x - u, y + v * u, z + .008), b: V(x + u, y + v * u, z + .008), t0: 0, t1: .02 });
}
