// The two folds that move several flaps at once: petal fold and fish base. Both work on a paper of size 1 around (0, 0).
import { Matrix4 } from 'three';
import { V } from './folds.js';
const rad = d => d * Math.PI / 180;
export const T = Math.tan(rad(22.5)), mid = (s, f) => s.pts(f).reduce((a, p) => a.add(p), V(0, 0)).divideScalar(f.poly.length);
export const EPS = .0022; const A = 1 - Math.SQRT1_2;               // the petal fold turns around the points (+-A, -A)
const basis = (x, r) => { const y = r.clone().addScaledVector(x, -r.dot(x)).normalize(); return new Matrix4().makeBasis(x, y, x.clone().cross(y)); };
export const at3 = (x, y, z) => new Matrix4().makeTranslation(x, y, z); const ray2 = q => V(Math.cos(rad(q)), Math.sin(rad(q)));
// How far the side has to turn (s) when the middle flap is lifted by p, so that the piece between them stays rigid
function follow(p) {
  if (p < 1e-6) return 0; if (p > Math.PI - 1e-6) return Math.PI;
  const b = rad(67.5), u = ray2(247.5), v = u.clone().applyMatrix4(new Matrix4().makeRotationX(-p)), x = v.dot(ray2(337.5)), y = v.z, c = Math.cos(b) * (1 - v.dot(u)) / Math.sin(b);
  return Math.atan2(y, x) - Math.acos(Math.min(1, c / Math.hypot(x, y)));
}
// Petal fold of the top flap: its lower tip goes up, both sides come to the middle
export function petal(s) {
  const top = Math.max(...s.cur.map(f => f.layer)), z = s.pts(s.cur.find(f => f.layer === top))[0].z, upper = f => f.layer === top, side = f => f.layer >= top - 1;
  for (const q of [1, -1]) for (const [pick, kind] of [[upper, 'valley'], [f => f.layer === top - 1, 'valley']]) s.split([0, -1], [q * A, -A], f => pick(f) && mid(s, f).x * q > 0, kind);
  s.split([-1, -A], [1, -A], upper, 'valley');
  for (const f of s.cur.filter(side)) {
    const c = mid(s, f), q = Math.sign(c.x), out = Math.abs(c.x) > T * (1 + c.y), kind = upper(f) ? (c.y > -A ? 0 : out ? 2 : 1) : out ? 3 : 0;      // 1 tip, 2 the piece between, 3 side
    if (!kind) continue;
    const flipX = new Matrix4().makeScale(q, 1, 1), add = kind === 2 ? 2 : kind === 1 ? 1 : 0;
    const fn = k => {
      const p = k * Math.PI, C = new Matrix4().makeRotationX(-p), Q = new Matrix4().makeRotationAxis(ray2(247.5), follow(p));
      const M = kind === 1 ? C : kind === 3 ? Q : basis(ray2(247.5).applyMatrix4(C), ray2(315).applyMatrix4(Q)).multiply(basis(ray2(247.5), ray2(315)).transpose());
      return at3(0, 0, add * EPS * k).multiply(flipX).multiply(at3(A, -A, z)).multiply(M).multiply(at3(-A, A, -z)).multiply(flipX);
    };
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M); f.layer = top + (kind === 2 ? 2 : 1); if (kind !== 2) f.up = !f.up; if (kind !== 3) f.tag.wing = f.tag.half;
  }
  s.marks.push({ kind: 'valley', a: V(-A, -A, z + .006), b: V(A, -A, z + .006), from: V(0, -1, z + .006), to: V(0, T, z + .006), t0: 0, t1: .02 });
}
// Fish base: on both sides four creases meet in the point (T, 0). All four edges come to the middle line
// and the side corners become two free flaps. Four creases in one point leave exactly one way to move:
// opposite creases turn by the same angle, and the half angles of neighbours stay in a fixed ratio.
const LEAN = (() => {                                  // that ratio, found once by asking that the pieces still meet
  const d = q => V(Math.cos(rad(q)), Math.sin(rad(q))), turn = (v, axis, a) => v.clone().applyAxisAngle(d(axis), a);
  const miss = k => { const r = 1.2, D = turn(d(45), 112.5, r), C = turn(d(0), 247.5, -2 * Math.atan(k * Math.tan(r / 2))); return D.dot(C) - Math.cos(rad(45)); };
  let best = 0; for (let k = .02, a = miss(k); k < 6; k += .01) { const b = miss(k + .01); if (a * b <= 0) { let lo = k, hi = k + .01; for (let n = 0; n < 60; n++) { const m = (lo + hi) / 2; if (miss(lo) * miss(m) <= 0) hi = m; else lo = m; } best = lo; break; } a = b; } return best;
})();
export function fish(s) {
  const D = [Math.SQRT1_2, 1 - Math.SQRT1_2], dir = q => V(Math.cos(rad(q)), Math.sin(rad(q)));
  for (const q of [1, -1]) {
    const own = f => mid(s, f).x * q > 0, I = [q * T, 0];
    s.split([0, 1], I, f => own(f) && mid(s, f).y > 0, 'valley'); s.split([0, -1], I, f => own(f) && mid(s, f).y < 0, 'valley');
    s.split(I, [q, 0], own, 'valley');
    s.split(I, [q * D[0], D[1]], f => { const c = mid(s, f); return own(f) && c.y > 0 && Math.abs(c.x) > T * (1 - c.y); }, 'mountain');
  }
  const basis = (x, r) => { const y = r.clone().addScaledVector(x, -r.dot(x)).normalize(); return new Matrix4().makeBasis(x, y, x.clone().cross(y)); };
  for (const f of s.cur) {
    const c = mid(s, f), q = Math.sign(c.x), x = Math.abs(c.x), side = new Matrix4().makeScale(q, 1, 1);
    const kind = x < T * (1 - Math.abs(c.y)) ? 0 : c.y < 0 ? 3 : (c.y - 0) * (D[0] - T) - (x - T) * D[1] > 0 ? 1 : 2;       // body, upper edge, flap, lower edge
    if (!kind) continue;
    const fn = k => {
      const a = k * Math.PI, b = k > .999999 ? Math.PI : 2 * Math.atan(LEAN * Math.tan(a / 2)), A = new Matrix4().makeRotationAxis(dir(112.5), a), B = new Matrix4().makeRotationAxis(dir(247.5), -b);
      const M = kind === 1 ? A : kind === 3 ? B : basis(dir(45).applyMatrix4(A), dir(0).applyMatrix4(B)).multiply(basis(dir(45), dir(0)).transpose());
      return new Matrix4().makeTranslation(0, 0, kind * .0022 * k).multiply(side).multiply(new Matrix4().makeTranslation(T, 0, 0)).multiply(M).multiply(new Matrix4().makeTranslation(-T, 0, 0)).multiply(side);
    };
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M); f.layer = kind; if (kind !== 2) f.up = !f.up;
  }
  // the lower edges also carry one half of each flap: crease them where the flap will stand up
  s.split([-1, 0], [1, 0], f => f.layer === 3, 'mountain');
  for (const f of s.cur) if (f.layer === 2 || (f.layer === 3 && mid(s, f).y > 0)) f.tag.wing = Math.sign(mid(s, f).x);
  s.marks.push({ kind: 'valley', a: V(-1, 0, .006), b: V(1, 0, .006), from: V(1, 0, .006), to: V(0, T, .006), t0: 0, t1: .02 });
}

// The same folds on a paper of any size and place: c is the point that takes the place of (0, 0), l its size
export function scaled(s, c, l, fold) {
  const N = new Matrix4().makeScale(1 / l, 1 / l, 1 / l).multiply(at3(-c[0], -c[1], 0)), H = N.clone().invert(), n = s.marks.length;
  for (const f of s.cur) f.M = N.clone().multiply(f.M);
  fold(s);
  for (const f of s.cur) { f.M = H.clone().multiply(f.M); f.ops = f.ops.map(o => o.fn ? { ...o, fn: k => H.clone().multiply(o.fn(k)).multiply(N) } : o); }
  for (const m of s.marks.slice(n)) for (const k of ['a', 'b', 'from', 'to']) m[k]?.applyMatrix4(H);
}
