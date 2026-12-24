// The green dragon. Two broad flaps are pleated on the left and right half of the sheet; then the belly line is folded
// and both ends are bent along it. The first bend at each end takes the corners of the flaps along: they become the legs.
import { Matrix4 } from 'three';
import { Sheet, diamond, V } from './folds.js';
const rad = d => d * Math.PI / 180, at = (y, z) => new Matrix4().makeTranslation(0, y, z), mean = P => P.reduce((a, p) => a.add(p), V(0, 0)).divideScalar(P.length);
const H = .22, D = .06, HANG = 1 - 2 * H - D;       // height of the body, how far the flaps hang below the belly, and where their corners lie then
const DEG = 68, THIN = .75, SLIM = .47, SH = .3, BACK = -.16, HINGE = [.1, .14], stand = { rx: 90, yaw: -122, pitch: 14 };
const side = f => f.tag.side, mid = (s, f) => mean(s.pts(f));      // s.pts gives the flat place, even when the paper already stands
const steep = c => Math.tan(rad(c.a));
// A bend is a crease that leaves the belly at height y and runs up both sides, a degrees from square to the belly. Everything beyond it turns.
// flaps: the big flaps turn too. Why it is exact: the turned part is the mirror image of its straight place, in the plane that holds
// both arms of the crease. With the belly open and flat there is nothing to turn, so every new bend starts from there.
const takes = (f, c) => c.flaps || !f.tag.flap, beyond = (s, f, c) => { const p = mid(s, f); return takes(f, c) && (p.y - c.y - p.x * side(f) * steep(c)) * c.end > 0; };
function mirror(c, t) {
  const p = V(Math.cos(rad(c.a)), Math.sin(rad(c.a))).applyMatrix4(new Matrix4().makeRotationY(t)), l = Math.hypot(p.y, p.z), y = -p.z / l, z = p.y / l;
  return at(c.y, 0).multiply(new Matrix4().set(1, 0, 0, 0, 0, 1 - 2 * y * y, -2 * y * z, 0, 0, -2 * y * z, 1 - 2 * z * z, 0, 0, 0, 0, 1)).multiply(at(-c.y, 0));
}
const flip = new Matrix4().makeScale(1, 1, -1);
function pose(f, chain, t, z0, press = 1) { const M = at(0, z0); for (const c of chain) M.multiply(mirror(c, t)); M.multiply(new Matrix4().makeRotationY(side(f) * t)); if (chain.length % 2) M.multiply(flip); return M.multiply(new Matrix4().makeScale(1, 1, 1 - THIN * press)).multiply(at(0, -z0)); }
// Opens the belly, adds a bend and closes it again. Without a bend: folds the belly for the first time.
function bend(s, c) {
  const first = !s.bends; s.bends ||= [];
  if (first) { s.split([0, -1], [0, 1], f => !side(f)); for (const f of s.cur) { f.tag.side ||= Math.sign(mid(s, f).x); f.B = f.M.clone(); } const z = s.cur.filter(f => !f.tag.wing && s.pts(f).some(p => Math.abs(p.x) < 1e-4)).map(f => s.pts(f)[0].z); s.z0 = (Math.min(...z) + Math.max(...z)) / 2; }
  const before = s.bends, after = c ? [...before, c].sort((p, q) => (p.y - q.y) * p.end) : before, old = f => before.filter(b => beyond(s, f, b));
  if (c) { const n = before.filter(o => o.end === c.end && (c.y - o.y) * c.end > 0).length; for (const h of [1, -1]) s.split([0, c.y], [h, c.y + steep(c)], f => side(f) === h && takes(f, c), n % 2 ? 'mountain' : 'valley'); }
  for (const f of s.cur) {
    const a = old(f), b = after.filter(o => beyond(s, f, o)), t = rad(DEG), W = s.pts(f), back = first ? new Matrix4() : pose(f, a, t, s.z0).invert();
    if (first) f.poly.forEach((p, i) => { const j = (i + 1) % W.length; if (side(f) > 0 && !f.tag.wing && Math.abs(W[i].x) + Math.abs(W[j].x) < 1e-6) s.creases.push({ a: p, b: f.poly[j], valley: !f.up }); });
    const fn = k => (first ? pose(f, b, t * k, s.z0, k) : k < .5 ? pose(f, a, t * (1 - 2 * k), s.z0) : pose(f, b, t * (2 * k - 1), s.z0)).multiply(back);
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M);
  }
  s.bends = after;
  // the new crease, drawn on the outside of both halves where the paper lies when the step starts
  if (c) for (const h of [1, -1]) { const G = pose({ tag: { side: h } }, before.filter(b => b.end === c.end), rad(DEG), s.z0), top = Math.max(...s.cur.map(f => s.pts(f)[0].z)) + .02, run = c.flaps ? H : (1 - Math.abs(c.y + (c.end > 0 ? SH : 0))) * H / (1 - SLIM); s.marks.push({ kind: 'valley', a: V(0, c.y, top).applyMatrix4(G), b: V(h * run, c.y + run * steep(c), top).applyMatrix4(G), t0: 0, t1: .02 }); }
}
// Eyes, given on the flat shape; after an odd number of bends the other side of the paper is outside
function eyes(s, list) {
  s.dots = list.map(([x, y, r]) => {
    const inside = f => { const W = s.pts(f); let a = 0, b = 0; W.forEach((p, i) => { const q = W[(i + 1) % W.length], k = (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x); if (k > -1e-9) a++; if (k < 1e-9) b++; }); return a === W.length || b === W.length; };
    const L = s.cur.filter(f => side(f) === Math.sign(x) && inside(f)), up = s.bends.filter(c => beyond(s, L[0], c)).length % 2 ? -1 : 1, f = L.sort((a, b) => (s.pts(b)[0].z - s.pts(a)[0].z) * up)[0], G = f.M.clone().multiply(f.F);
    return { p: V(x, y, s.pts(f)[0].z + up * .004 / (1 - THIN)).applyMatrix4(G), n: V(0, 0, up).transformDirection(G), r };
  });
}
export function wyrm() {
  const s = new Sheet(diamond);
  s.step({ title: 'Make the creases', fold: 'valley', text: 'Crease both diagonals and open the paper again. The upright line becomes the belly. The level line runs through both wings.' }, s => {
    s.fold([0, 1], [0, -1], 'valley', { back: true, t: [0, .5] }); s.fold([1, 0], [-1, 0], 'valley', { back: true, t: [.5, 1] });
  });
  if (SH) s.step({ title: 'Shorten the back', fold: 'pleat', text: 'Fold the top corner down, a little below the middle. Then fold it up again a bit lower. This pleat makes the body short and sweeps the wings back.' }, s => {
    s.fold([-1, BACK], [1, BACK], 'valley', { t: [0, .5] }); const low = new Set(s.cur.filter(f => !f.ops.length));
    s.fold([1, BACK - SH / 2], [-1, BACK - SH / 2], 'valley', { t: [.5, 1], pick: f => !low.has(f) });
  });
  const pleat = h => {
    const line = (x, y0, y1) => h > 0 ? [[x, y1], [x, y0]] : [[-x, y0], [-x, y1]];
    s.fold(...line(H, -1, 1), 'valley', { t: [0, .5] });
    for (const f of s.cur) if (f.ops.length) { f.tag.wing = 1; f.tag.side = h; }
    s.fold(...line(-D, 1, -1).map(p => [p[0], p[1]]), 'valley', { t: [.5, 1], pick: f => side(f) === h });
    for (const f of s.cur) if (side(f) === h && f.ops.length === 2) f.tag.flap = 1;
  };
  s.step({ title: 'First wing', fold: 'pleat', text: 'Fold the right corner over to the left. Then fold it back to the right, so that the new edge lies just past the middle line. All layers go together.' }, () => pleat(1));
  s.step({ title: 'Second wing', fold: 'pleat', text: 'Do the same with the left corner. Both edges overlap a little in the middle.' }, () => {
    for (const f of s.cur) f.ops = []; pleat(-1);
  });
  s.step({ title: 'Slim the ends', fold: 'mountain', text: 'At the top and at the bottom, fold both corners behind so that a long point is left. The upper point becomes the neck, the lower one the tail.' }, s => {
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([h, e], i) => { const o = e > 0 ? SH : 0, p = [h * H, e * (SLIM - o)], q = [0, e * (1 - o)]; const all = s.cur, own = f => !f.tag.flap && !f.ops.length && mid(s, f).y * e > 0;
      // each corner only goes behind the paper it lies on, so the pile stays thin
      s.cur = all.filter(own); s.fold(...(h * e > 0 ? [q, p] : [p, q]), 'mountain', { t: [i / 4, (i + 1) / 4] }); s.cur = [...all.filter(f => !own(f)), ...s.cur]; });
    for (const f of s.cur) f.tag.side ||= f.ops.length ? Math.sign(mid(s, f).x) : 0;
  });
  s.step({ title: 'Fold the belly', fold: 'mountain', view: stand, text: 'Fold it in half along the middle line, away from you, with the wings outside. Turn it so that the fold is at the bottom.' }, s => bend(s));
  const go = (title, text, c, fold = 'valley') => s.step({ title, text, fold, view: stand }, s => bend(s, c));
  go('Front legs', 'Open the belly a little and bend the whole front end down, wings included. The lower corners of the wings swing below the belly: these are the front legs. Close the belly again.', { y: .38 - SH, a: -17, end: 1, flaps: true });
  go('Raise the neck', 'Open the belly once more. Bend the long point up again just in front of the legs, but leave the legs where they are.', { y: HANG + .02 - SH, a: 12, end: 1 });
  go('Hind legs', 'Do the same at the back: bend the end down until the rear corners of the wings hang below the belly.', { y: -.395, a: 9, end: -1, flaps: true });
  go('Straighten the tail', 'Bend the tail back out behind the hind legs, so that it points straight back.', { y: -HANG - .005, a: 3, end: -1 });
  go('Bend the head', 'Open the tip of the neck and bend it forward and down.', { y: .885 - SH, a: -40, end: 1 });
  go('Fold the horn', 'Bend the very tip back up. It stands above the head like a horn.', { y: .94 - SH, a: -12, end: 1 });
  s.step({ title: 'Spread the wings', fold: 'valley', view: stand, text: 'Fold both wings out to the side, just above the legs. Then draw the eyes. Your dragon stands on its four feet.' }, s => {
    const [lo, hi] = HINGE, h2 = y => lo + (hi - lo) * (y + 1) / 2;
    for (const h of [1, -1]) s.split([h * lo, -1], [h * hi, 1], f => f.tag.flap && side(f) === h && !s.bends.some(c => beyond(s, f, c)), 'mountain');
    for (const f of s.cur) f.F = f.B.clone().invert();
    for (const h of [1, -1]) s.bend(f => { const p = mid(s, f); return f.tag.flap && side(f) === h && !s.bends.some(c => beyond(s, f, c)) && p.x * h > h2(p.y); }, [h * lo, -1, s.z0], [h * hi, 1, s.z0], -h * 26);
    eyes(s, [[.017, .612, .007], [-.017, .612, .007]]);
  });
  return s;
}
