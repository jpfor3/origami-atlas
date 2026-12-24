// Animals worked out for this app. All start from a few flat folds; then the spine is folded and
// the neck, trunk or tail is bent along it with reverse folds.
import { Matrix4 } from 'three';
import { Sheet, diamond, V, makers } from './folds.js';
import { collapse } from './custom.js';
import { reverse as turnIn } from './reverse.js';
import { squash, squashes } from './open.js';
import { EPS, T, mid, at3, petal, fish } from './bases.js';
import { wyrm } from './wyrm.js';
const rad = d => d * Math.PI / 180, FACE = { rx: -8, yaw: 26, pitch: 10 };

// Folds the paper into a tent along x = 0 and bends it at every "vee" on the way.
//   vee: { y, a, end }: two creases leave the spine at height y, a degrees above the level line; end: 1 the part above bends, -1 the part below
// Why this is exact: with the tent open by any angle, the bent part is the mirror image of its straight
// position, in the plane that holds both creases. A mirrored flat piece is the same piece turned over.
export function spine(s, { deg, up = 1, vees = [], stay = () => false, t = [0, 1] }) {
  const near = f => s.cur.filter(g => !stay(g)).reduce((z, g) => s.pts(g).reduce((q, p) => Math.abs(p.x) < 1e-4 ? [...q, p.z] : q, z), f), zs = near([]), z0 = (Math.min(...zs) + Math.max(...zs)) / 2;
  s.split([0, -1], [0, 1]);
  const right = f => mid(s, f).x > 0, ray = v => [Math.cos(rad(v.a)), Math.sin(rad(v.a))];
  const beyond = (f, v) => { const c = mid(s, f), [x, y] = ray(v); return !stay(f) && (c.y - v.y - Math.abs(c.x) * y / x) * v.end > 0; };
  const tent = (th, side) => new Matrix4().makeRotationY(side * up * th);
  const mirror = (v, th) => {
    const [x, y] = ray(v), c = V(x, y).applyMatrix4(tent(th, 1)), l = Math.hypot(c.y, c.z), ny = -c.z / l, nz = c.y / l;
    const R = new Matrix4().set(1, 0, 0, 0, 0, 1 - 2 * ny * ny, -2 * ny * nz, 0, 0, -2 * ny * nz, 1 - 2 * nz * nz, 0, 0, 0, 0, 1);
    return new Matrix4().makeTranslation(0, v.y, 0).multiply(R).multiply(new Matrix4().makeTranslation(0, -v.y, 0));
  };
  const flip = new Matrix4().makeScale(1, 1, -1), order = [...vees].sort((p, q) => (p.y - q.y) * p.end);
  for (const v of order) {
    const [x, y] = ray(v), th = rad(deg), out = V(0, v.end), k = out.clone().transformDirection(mirror(v, th)).dot(V(0, 0, 1).applyMatrix4(tent(th, 1)));
    // every bend turns the paper over, so the next crease is of the other kind
    const n = order.filter(w => w.end === v.end && (v.y - w.y) * v.end > 1e-6).length, kind = (k > 0) !== !!(n % 2) ? 'valley' : 'mountain';
    s.split([0, v.y], [x, v.y + y], f => !stay(f) && right(f), kind); s.split([0, v.y], [-x, v.y + y], f => !stay(f) && !right(f), kind);
  }
  s.freeze();
  const low = new Matrix4().makeTranslation(0, 0, -z0), high = new Matrix4().makeTranslation(0, 0, z0);
  for (const f of s.cur) {
    const side = right(f) ? 1 : -1, chain = order.filter(v => beyond(f, v));
    if (side > 0) f.poly.forEach((p, i) => { const q = f.poly[(i + 1) % f.poly.length], W = s.pts(f); if (Math.abs(W[i].x) < 1e-6 && Math.abs(W[(i + 1) % W.length].x) < 1e-6) s.creases.push({ a: p, b: q, valley: ((up < 0) !== !!(chain.length % 2)) === f.up }); });
    const fn = k => { const M = high.clone(); for (const v of chain) M.multiply(mirror(v, rad(deg) * k)); M.multiply(tent(rad(deg) * k, side)); if (chain.length % 2) M.multiply(flip); return M.multiply(low); };
    f.ops.push({ fn, t0: t[0], t1: t[1] }); f.M = fn(1).multiply(f.M);
  }
  s.marks.push({ kind: up > 0 ? 'mountain' : 'valley', a: V(0, Math.min(...s.cur.flatMap(f => s.pts(f, f.M.clone().identity().multiply(f.F.clone().invert())).filter(p => Math.abs(p.x) < 1e-4).map(p => p.y))), z0 + .01), b: V(0, Math.max(...s.cur.flatMap(f => s.pts(f, f.F.clone().invert()).filter(p => Math.abs(p.x) < 1e-4).map(p => p.y))), z0 + .01), t0: t[0], t1: t[0] + .02 });
}
// Eyes, given on the flat shape before the spine was folded; they sit on the outermost layer
function eyes(s, list, up = 1) {
  const inside = (f, x, y) => { const W = s.pts(f, f.F.clone().invert()); let a = 0, b = 0; W.forEach((p, i) => { const q = W[(i + 1) % W.length], k = (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x); if (k > -1e-9) a++; if (k < 1e-9) b++; }); return a === W.length || b === W.length; };
  s.dots = list.map(([x, y, r]) => {
    const f = s.cur.filter(f => inside(f, x, y)).sort((a, b) => (b.layer - a.layer) * up)[0], G = f.M.clone().multiply(f.F), z = s.pts(f, f.F.clone().invert())[0].z;
    return { p: V(x, y, z + up * .004).applyMatrix4(G), n: V(0, 0, up).transformDirection(G), r };
  });
}
// The kite: its wide corners lie at (W, T), its loose edges run from there to the middle
const W = 2 - Math.SQRT2;
const kite = s => { s.fold([T, 0], [0, -1], 'valley', { t: [0, .5] }); s.fold([0, -1], [-T, 0], 'valley', { t: [.5, 1] }); };
// Fold the two loose flaps out again along a line from the corner (x, y) to (0, h), so that they stick out past the edge
const flaps = (s, x, y, h) => {
  const side = q => f => f.layer > 0 && mid(s, f).x * q > 0, mark = q => { for (const f of s.cur) if (f.ops.length && mid(s, f).x * q > 0) f.tag.wing = q; };
  s.fold([0, h], [x, y], 'valley', { t: [0, .5], pick: side(1) }); mark(1);
  s.fold([-x, y], [0, h], 'valley', { t: [.5, 1], pick: side(-1) }); mark(-1);
};
const wing = f => !!f.tag.wing;

export function swan() {
  const s = new Sheet(diamond), n = Math.tan(rad(11.25));
  s.step({ title: 'Crease the middle', fold: 'valley', text: 'Fold the right corner onto the left corner, then open the paper again. The line you get is the middle of the swan.' }, s => s.fold([0, 1], [0, -1], 'valley', { back: true, pick: null }));
  s.step({ title: 'Fold a kite', fold: 'kite', text: 'Bring both upper edges to the middle line. The paper now looks like a kite.' }, s => { s.fold([0, 1], [T, 0], 'valley', { t: [0, .5] }); s.fold([-T, 0], [0, 1], 'valley', { t: [.5, 1] }); });
  s.step({ title: 'Turn the paper over', text: 'Flip it from left to right. The point still faces away from you.' }, s => s.turnOver());
  s.step({ title: 'Make it narrower', fold: 'kite', text: 'Fold the long edges to the middle line again. The narrow point becomes the neck.' }, s => { s.fold([0, 1], [n, 0], 'valley', { t: [0, .5] }); s.fold([-n, 0], [0, 1], 'valley', { t: [.5, 1] }); });
  s.step({ title: 'Raise the neck', fold: 'mountain', view: { rx: -90, yaw: 128, pitch: 16 }, text: 'Fold the body in half along the middle, away from you. While it closes, bend the neck up and the head forward. Crease both bends first; then they snap into place. Your swan stands on its own.' },
    s => spine(s, { deg: 56, vees: [{ y: .02, a: -32, end: 1 }, { y: .76, a: -38, end: 1 }] }));
  return s;
}

function elephant() {
  const s = new Sheet(diamond);
  s.step({ title: 'Fold a kite', fold: 'kite', text: 'Bring both lower edges to the middle line. The long point at the bottom becomes the trunk.' }, kite);
  s.step({ title: 'Fold out the ears', fold: 'valley', text: 'Fold both loose flaps outward at a slant, starting at the wide corners. An elephant needs big ears.' }, s => flaps(s, W, T, -.42));
  s.step({ title: 'Flatten the head', fold: 'valley', text: 'Fold the top point down.' }, s => s.fold([-1, .62], [1, .62], 'valley'));
  s.step({ title: 'Turn it over', text: 'The smooth side is the face.' }, s => s.turnOver());
  s.step({ title: 'Curl the trunk', fold: 'mountain', view: FACE, text: 'Press a soft ridge down the middle. Bend the trunk up three times, a little more each time. Then draw the eyes.' },
    s => spine(s, { deg: 30, stay: wing, vees: [{ y: -.56, a: 52, end: -1 }, { y: -.7, a: -46, end: -1 }, { y: -.84, a: 46, end: -1 }] }));
  eyes(s, [[.17, .16, .034], [-.17, .16, .034]]);
  return s;
}

function dragon() {
  const s = new Sheet(diamond);
  s.step({ title: 'Crease both ends', fold: 'valley', text: 'Start with the coloured side down. Fold all four edges to the middle line, one after the other, and open the paper again each time.' }, s => {
    [[[0, 1], [T, 0]], [[-T, 0], [0, 1]], [[T, 0], [0, -1]], [[0, -1], [-T, 0]]].forEach(([a, b], i) => s.fold(a, b, 'valley', { back: true, t: [i / 4, (i + 1) / 4] }));
  });
  s.step({ title: 'Pinch the wings', fold: 'valley', text: 'Now bring all four edges to the middle at once. Pinch the side corners together; they rise by themselves. Lay both flaps towards the tail. This is the fish base.' }, fish);
  s.step({ title: 'Raise the neck', fold: 'mountain', view: { rx: -104, yaw: -146, pitch: 24 }, text: 'Fold the body in half along the back, away from you. Bend the neck up and the head forward, and curl the tail. Crease the bends first; then they snap into place.' },
    s => spine(s, { deg: 62, stay: wing, vees: [{ y: -.44, a: 46, end: -1 }, { y: -.74, a: 52, end: -1 }, { y: .6, a: -50, end: 1 }, { y: .82, a: 52, end: 1 }] }));
  s.step({ title: 'Spread the wings', fold: 'valley', view: { rx: -104, yaw: -146, pitch: 24 }, text: 'Lift both flaps until they stand out from the back. Draw the eyes. The dragon rests on its two feet and its tail.' }, s => {
    s.bend(f => f.tag.wing === 1, [0, 0, 0], [1, 0, 0], 100); s.bend(f => f.tag.wing === -1, [0, 0, 0], [1, 0, 0], 100);
  });
  eyes(s, [[.032, -.86, .013], [-.032, -.86, .013]]);
  return s;
}

function whale() {
  const s = new Sheet(diamond), y = (1 + T) / 2;
  s.step({ title: 'Fold a kite', fold: 'kite', text: 'Bring both lower edges to the middle line. The long point becomes the tail.' }, kite);
  s.step({ title: 'Blunt the head', fold: 'valley', text: 'Fold the top point down to the edge of the flaps.' }, s => s.fold([-1, y], [1, y], 'valley'));
  s.step({ title: 'Turn it over', text: 'Flip it from left to right.' }, s => s.turnOver());
  s.step({ title: 'Lift the tail', fold: 'mountain', view: { rx: -80, yaw: 52, pitch: 16 }, text: 'Fold it in half along the back. Bend the tail up and its tip back again, then draw the eyes.' },
    s => spine(s, { deg: 60, vees: [{ y: -.5, a: 58, end: -1 }, { y: -.8, a: 50, end: -1 }] }));
  eyes(s, [[.27, .4, .03], [-.27, .4, .03]]);
  return s;
}

function penguin() {
  const s = new Sheet(diamond), k = Math.tan(rad(25));
  s.step({ title: 'Fold the coat', fold: 'valley', text: 'Start with the white side up. Fold both side corners in until they almost meet. A strip of white stays free: the belly.' }, s => { s.fold([0, 1], [k, 0], 'valley', { t: [0, .5] }); s.fold([-k, 0], [0, 1], 'valley', { t: [.5, 1] }); });
  s.step({ title: 'Make the feet', fold: 'mountain', text: 'Fold the bottom point behind.' }, s => s.fold([1, -.5], [-1, -.5], 'mountain'));
  s.step({ title: 'Bend the head', fold: 'valley', view: { rx: 0, yaw: 38, pitch: 12 }, text: 'Fold it gently in half and bend the top point forward. That is the head with the beak. It stands on its own.' },
    s => spine(s, { deg: 48, up: -1, vees: [{ y: .5, a: 44, end: 1 }] }));
  eyes(s, [[.07, .74, .018], [-.07, .74, .018]], -1);
  return s;
}
// ---- The crane. The closed square base lies with its closed corner at (0, 0) and its open corners at (0, -1).
const gapZ = s => { const z = h => s.cur.filter(f => f.tag.half === h).flatMap(f => s.pts(f).map(p => p.z)), a = z(1), b = z(-1), hi = Math.min(...a) > Math.max(...b); return { z0: hi ? (Math.min(...a) + Math.max(...b)) / 2 : (Math.max(...a) + Math.min(...b)) / 2, front: hi ? 1 : -1 }; };
// Narrow the front half: both lower edges to the middle line
function narrow(s) {
  const n = Math.tan(rad(11.25)), h = gapZ(s).front;
  s.fold([n, 0], [0, -1], 'valley', { t: [0, .5], pick: f => f.tag.half === h }); s.fold([0, -1], [-n, 0], 'valley', { t: [.5, 1], pick: f => f.tag.half === h });
}
// Reverse fold of the lower point on side q. The front and the back of that side open like a book until they
// lie in one plane; there the point can be turned over at its creases; then the book closes again.
function reverse(s, q, vees) {
  const { z0, front } = gapZ(s), own = f => mid(s, f).x * q > 0, half = f => f.tag.half * front, ray = v => [q * Math.cos(rad(v.a)), Math.sin(rad(v.a))];
  const beyond = (f, v) => { const c = mid(s, f), [x, y] = ray(v); return c.y < v.y + c.x * y / x; };
  vees.forEach((v, i) => { const [x, y] = ray(v); s.split([0, v.y], [x, v.y + y], f => own(f) && mid(s, f).y < -.2 || (own(f) && s.pts(f).some(p => p.y < v.y)), i % 2 ? 'mountain' : 'valley'); });
  for (const f of s.cur.filter(own)) {
    const h = half(f), chain = vees.filter(v => beyond(f, v));
    const fn = k => {
      const back = k >= .5, open = Math.PI / 2 * (back ? 2 - 2 * k : 2 * k), M = at3(0, 0, z0);
      if (back) for (const v of chain) { const [x, y] = ray(v), px = x * Math.cos(open), l = Math.hypot(px, y), nx = -y / l, ny = px / l; M.multiply(at3(0, v.y, 0)).multiply(new Matrix4().set(1 - 2 * nx * nx, -2 * nx * ny, 0, 0, -2 * nx * ny, 1 - 2 * ny * ny, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)).multiply(at3(0, -v.y, 0)); }
      M.multiply(new Matrix4().makeRotationY(-q * h * open));
      // the point ends between the other layers, so its own layers move closer together
      if (back) for (const v of chain) M.multiply(new Matrix4().makeScale(1, 1, -(.35 + .65 * open / (Math.PI / 2))));
      return M.multiply(at3(0, 0, -z0));
    };
    f.ops.push({ fn, t0: 0, t1: 1 }); f.M = fn(1).multiply(f.M);
  }
  const [x, y] = ray(vees[0]); s.marks.push({ kind: 'valley', a: V(0, vees[0].y, z0 + .05), b: V(x * .16, vees[0].y + y * .16, z0 + .05), from: V(0, -1, z0 + .05), to: V(q * .4, .2, z0 + .05), t0: 0, t1: .02 });
}
export function crane() {
  const s = new Sheet(diamond), stand = { rx: 0, yaw: 0, pitch: 8 };
  s.step({ title: 'Make the creases', fold: 'valley', text: 'Start with the coloured side down. Crease both middle lines from edge to edge and the upright diagonal, towards you. Crease the level diagonal the other way. Open the paper after each fold.' }, s => {
    [[[-1, -1], [1, 1], 'valley'], [[1, -1], [-1, 1], 'valley'], [[0, 1], [0, -1], 'valley'], [[1, 0], [-1, 0], 'mountain']].forEach(([a, b, k], i) => s.fold(a, b, k, { back: true, t: [i / 4, (i + 1) / 4] }));
  });
  s.step({ title: 'Collapse to a square', fold: 'valley', text: 'Bring the left and right corner together at the bottom and lay the top corner over them. This is the square base. The open corners point down.' }, s => { collapse(s, { dir: 'valley' }); for (const f of s.cur) f.tag.half = f.layer > 1 ? 1 : -1; });
  s.step({ title: 'Petal fold', fold: 'valley', text: 'First fold the lower edges of the top flap to the middle line and the top corner down, and open them again. Now lift the lowest point of the top layer all the way up. The sides follow to the middle by themselves.' }, petal);
  s.step({ title: 'Turn it over', text: 'Flip it from left to right.' }, s => s.turnOver());
  s.step({ title: 'Petal fold again', fold: 'valley', text: 'Do the same on this side. This is the bird base: two wings point up, two legs point down.' }, petal);
  s.step({ title: 'Narrow the legs', fold: 'valley', text: 'Fold both lower edges to the middle line, only the front layers.' }, narrow);
  s.step({ title: 'Turn it over', text: 'Flip it from left to right.' }, s => s.turnOver());
  s.step({ title: 'Narrow the other side', fold: 'valley', text: 'Fold both lower edges to the middle line here too.' }, narrow);
  s.step({ title: 'Neck and head', fold: 'valley', view: stand, text: 'Open the right side like a book, turn the thin leg up between the layers and close the side again. Then turn the tip down in the same way: that is the head.' }, s => reverse(s, 1, [{ y: -.296, a: -21 }, { y: -.83, a: -50 }]));
  s.step({ title: 'Tail', fold: 'valley', view: stand, text: 'Do the same with the left leg. It becomes the tail and stays straight.' }, s => reverse(s, -1, [{ y: -.296, a: -19 }]));
  s.step({ title: 'Wings down', fold: 'valley', view: { rx: 0, yaw: 38, pitch: 24 }, text: 'Fold both wings down until they lie straight out to both sides. Pull gently at the neck and the tail to round the back. Your crane is ready.' }, s => {
    // The wings fold down at the body and droop a little more towards their tips
    const y = -.045, droop = [.04, .1, .16, .22, .28, .34], wing = f => f.tag.wing && mid(s, f).y > y; for (const h of [y, ...droop]) s.split([-1, h], [1, h], f => !!f.tag.wing, h === y ? 'valley' : 'soft'); s.freeze();
    const { front } = gapZ(s);
    for (const h of [1, -1]) {
      const own = s.cur.filter(f => wing(f) && f.tag.half === h), high = new Map(own.map(f => [f, mid(s, f).y])), z = own.map(f => s.pts(f)[0].z), at = (Math.min(...z) + Math.max(...z)) / 2;
      [[y, 87], ...droop.map(v => [v, 2.5])].forEach(([v, deg]) => s.bend(f => high.get(f) > v, [-1, v, at], [1, v, at], deg * h * front));
    }
  });
  return s;
}
makers.swan = swan; makers.crane = crane;
// For the fold guide: a square that is already folded in half, corner to corner, and then once more in reverse
makers.squash = s => { s.cur[0].poly = [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]; s.outline = s.cur[0].poly; s.fold([1, 0], [-1, 0], 'valley'); s.fold([0, 1], [0, -1], 'valley'); s.cur = s.cur.map(f => ({ ...f, M0: f.M.clone(), ops: [], tag: {} })); s.marks.length = 0; squash(s, [1, -1], [0, 0], squashes(s, [1, -1], [0, 0]).length - 1); };
makers.turn = s => { s.cur[0].poly = diamond.map(p => p.map(x => x * .95)); s.outline = s.cur[0].poly; s.fold([1, 0], [-1, 0], 'valley'); s.cur = s.cur.map(f => ({ ...f, M0: f.M.clone(), ops: [], tag: {} })); s.marks.length = 0; turnIn(s, [.35 + Math.cos(1.1), Math.sin(1.1)], [.35, 0]); };
const base = { bg: '#0b0b0d', ink: '#f3f2ef', pattern: 'plain', sheet: '15 × 15 cm' };
export const CREATURES = [
  { ...base, id: 'dragon', name: 'Little dragon', jp: '竜', paper: '#5f8a78', back: '#d8bd86', shine: .7, level: 'Hard', min: 15, make: dragon, about: 'Worked out for this app from the old fish base.' },
  { ...base, id: 'elephant', name: 'Elephant', jp: '象', paper: '#8f949f', back: '#e6e4df', shine: .6, level: 'Easy', min: 6, make: elephant, about: 'Worked out for this app. The trunk stays up on its own.' },
  { ...base, id: 'whale', name: 'Whale', jp: '鯨', paper: '#6f86a6', back: '#e4e8ee', shine: .7, level: 'Easy', min: 5, make: whale, about: 'Four steps and a tail.' },
  { ...base, id: 'penguin', name: 'Penguin', jp: 'ペンギン', paper: '#4b4d58', back: '#f2f0eb', shine: .5, level: 'Easy', min: 4, make: penguin, about: 'Stands on its own.' },
  { ...base, id: 'wyrm', name: 'Green dragon', jp: '緑竜', paper: '#4f7f62', back: '#7fa588', shine: .7, level: 'Expert', min: 30, sheet: '25 × 25 cm', make: wyrm, about: 'After a dragon by Ladislav Kaňka, made simpler for this app. Take thin, large paper.' },
];
