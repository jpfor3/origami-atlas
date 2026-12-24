// Paper folding engine and the model data.
// A sheet is a list of convex faces. Every fold splits faces along a line and
// rotates one side, so each in-between state is exact geometry, not a keyframe.
import * as THREE from 'three';
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const EPS = 0.0022;                       // distance between two paper layers
const rad = d => d * Math.PI / 180;

export function rotAbout(p, d, angle) {
  return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)
    .multiply(new THREE.Matrix4().makeRotationAxis(d, angle))
    .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}

export class Sheet {
  constructor(outline) {
    this.outline = outline;
    this.cur = [{ poly: outline.map(p => p.slice()), M0: new THREE.Matrix4(), M: new THREE.Matrix4(), ops: [], layer: 0, up: true, tag: {} }];
    this.steps = [];
    this.creases = [];
  }
  pts(f, M = f.B || f.M) { return f.poly.map(p => V(p[0], p[1]).applyMatrix4(M)); }

  zero() { const f = this.cur[0]; return this.pts(f)[0].z - f.layer * EPS; }

  // Split faces along the line a-b (current folded position); returns those on the left of a->b.
  split(a, b, pick, kind) {
    const side = p => (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]);
    const out = [], moving = [];
    for (const f of this.cur) {
      if (pick && !pick(f)) { out.push(f); continue; }
      const w = this.pts(f), s = w.map(side), L = [], R = [], cut = [];
      f.poly.forEach((p, i) => {
        const j = (i + 1) % f.poly.length;
        if (s[i] >= -1e-6) L.push(p);
        if (s[i] <= 1e-6) R.push(p);
        if (Math.abs(s[i]) <= 1e-6) cut.push(p);
        if ((s[i] > 1e-6 && s[j] < -1e-6) || (s[i] < -1e-6 && s[j] > 1e-6)) {
          const t = s[i] / (s[i] - s[j]), q = f.poly[j];
          const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          L.push(m); R.push(m); cut.push(m);
        }
      });
      const hasL = s.some(x => x > 1e-6), hasR = s.some(x => x < -1e-6);
      if (hasL && hasR) {
        const g = { ...f, src: f, poly: L, ops: f.ops.slice(), tag: { ...f.tag } };
        out.push({ ...f, poly: R, ops: f.ops.slice(), tag: { ...f.tag } }, g);
        moving.push(g);
        if (kind === 'soft') (this.soft ||= []).push(cut);       // paper that curves, without a crease
        else if (kind) this.creases.push({ a: cut[0], b: cut[1], valley: (kind === 'valley') === f.up });
      } else { out.push(f); if (hasL) moving.push(f); }
    }
    this.cur = out;
    return moving;
  }
  rotate(faces, p, d, angle, t0, t1, back) {
    const R = rotAbout(p, d, back ? 0 : angle);
    for (const f of faces) { f.ops.push({ p, d, angle, t0, t1, back }); f.M = R.clone().multiply(f.M); }
  }
  // Flat fold. kind: valley (towards you) or mountain (away). back: fold, then open again.
  fold(a, b, kind, { pick, t = [0, 1], back = false, sum } = {}) {
    const mv = this.split(a, b, pick, kind), set = new Set(mv);
    const rest = this.cur.filter(f => !set.has(f)).map(f => f.layer);
    const ml = mv.map(f => f.layer), lo = Math.min(...ml), hi = Math.max(...ml);
    const k2 = sum ?? (kind === 'valley' ? Math.max(...rest, lo - 1) + 1 + hi : Math.min(...rest, hi + 1) - 1 + lo);
    const d = V(b[0] - a[0], b[1] - a[1]).normalize();
    const z = k2 / 2 * EPS;
    this.rotate(mv, V(a[0], a[1], z), d, kind === 'valley' ? Math.PI : -Math.PI, t[0], t[1], back);
    if (!back) for (const f of mv) { f.layer = k2 - f.layer; f.up = !f.up; }
    // ends of the drawn fold line, and the arrow from the moving point to its target
    const seg = mv.flatMap(f => this.pts(f, back ? f.M : rotAbout(V(a[0], a[1], z), d, kind === 'valley' ? -Math.PI : Math.PI).multiply(f.M)));
    const along = seg.map(p => ({ k: (p.x - a[0]) * d.x + (p.y - a[1]) * d.y, h: Math.abs((p.x - a[0]) * d.y - (p.y - a[1]) * d.x), p }));
    const on = along.filter(q => q.h < 1e-3).map(q => q.k);
    const far = along.reduce((m, q) => q.h > m.h ? q : m).p;
    const k0 = Math.min(...on), k1 = Math.max(...on), at = k => V(a[0] + d.x * k, a[1] + d.y * k, Math.max(hi, ...rest) * EPS + .006);
    this.marks.push({ kind, a: at(k0), b: at(k1), from: far.clone(), to: far.clone().applyMatrix4(rotAbout(V(a[0], a[1], z), d, Math.PI)), t0: t[0], t1: t[1] });
  }
  turnOver() {
    const l = this.cur.map(f => f.layer), k2 = Math.min(...l) + Math.max(...l);
    this.rotate(this.cur, V(0, 0, k2 / 2 * EPS), V(0, 1, 0), Math.PI, 0, 1);
    for (const f of this.cur) { f.layer = k2 - f.layer; f.up = !f.up; }
  }
  // From here the paper leaves the table. Remember the flat position to describe later axes.
  freeze() {
    for (const f of this.cur) { f.F = f.M.clone().invert(); f.c = this.pts(f).reduce((s, p) => s.add(p), V(0, 0)).divideScalar(f.poly.length); }
  }
  bend(pick, a, b, deg, t = [0, 1]) {
    const fs = this.cur.filter(pick), T = fs[0].M.clone().multiply(fs[0].F);
    const p = V(...a).applyMatrix4(T), q = V(...b).applyMatrix4(T);
    this.rotate(fs, p, q.sub(p).normalize(), rad(deg), t[0], t[1]);
  }
  spin(pick, point, dir, deg, t = [0, 1]) {
    const fs = this.cur.filter(pick), T = fs[0].M.clone().multiply(fs[0].F);
    this.rotate(fs, V(...point).applyMatrix4(T), V(...dir), rad(deg), t[0], t[1]);
  }
  step(info, run) {
    this.marks = [];
    run?.(this);
    this.steps.push({ ...info, marks: this.marks, faces: this.cur, creases: this.creases.length });
    this.cur = this.cur.map(f => ({ ...f, M0: f.M.clone(), ops: [], tag: { ...f.tag } }));
    return this;
  }
  // All faces at step i, progress t (0..1).
  at(i, t) {
    return this.steps[i].faces.map(f => {
      const M = f.M0.clone();
      for (const o of f.ops) {
        let k = Math.min(1, Math.max(0, (t - o.t0) / (o.t1 - o.t0)));
        if (o.back) k = k < .5 ? k * 2 : 2 - k * 2;
        k = k * k * (3 - 2 * k);
        if (k > 0) M.premultiply(o.fn ? o.fn(k) : rotAbout(o.p, o.d, o.angle * k));
      }
      return { poly: f.poly, layer: f.layer, pts: f.poly.map(p => V(p[0], p[1]).applyMatrix4(M)) };
    });
  }
}

export const diamond = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const rect = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
const ray = (x, y, deg) => [[x, y], [x + Math.cos(rad(deg)), y + Math.sin(rad(deg))]];
const L = f => f.c.x < 0, R = f => f.c.x > 0;
// views: rx turns the paper from lying on the table; yaw and pitch place the camera
const TABLE = { rx: -90, yaw: 0, pitch: 62 };
const FACE = { rx: -14, yaw: 24, pitch: 10 };

function plane() {
  const s = new Sheet(rect(.62, .877)), h = .877;
  s.step({ title: 'Crease the middle', fold: 'valley', text: 'Fold the sheet in half lengthwise, then open it again.' }, s => s.fold([0, h], [0, -h], 'valley', { back: true }));
  s.step({ title: 'Corners to the middle', fold: 'valley', text: 'Fold both top corners to the middle line. You get a point like a house roof.' }, s => {
    s.fold(...ray(0, h, -45), 'valley', { t: [0, .5] });
    s.fold([-1, h - 1], [0, h], 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Fold the edges in again', fold: 'kite', text: 'Bring the slanted edges to the middle line. The sharper the point, the faster it flies.' }, s => {
    s.fold(...ray(0, h, -67.5), 'valley', { t: [0, .5] });
    s.fold([-Math.tan(rad(22.5)), h - 1], [0, h], 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Fold it in half', fold: 'mountain', view: { rx: 74, yaw: -40, pitch: 26 }, text: 'Fold both sides away from you. All the flaps are now on the outside.' }, s => {
    s.split([0, h], [0, -h]); s.split([.11, -h], [.11, h]); s.split([-.11, -h], [-.11, h]);
    s.freeze();
    s.bend(R, [0, 1, 0], [0, -1, 0], 84, [.25, 1]);
    s.bend(L, [0, 1, 0], [0, -1, 0], -84, [.25, 1]);
  });
  s.step({ title: 'Fold down the wings', fold: 'valley', view: { rx: 98, yaw: -38, pitch: 30 }, text: 'Fold each wing down, level with the body. Both wings need the same angle, or the dart will turn.' }, s => {
    s.bend(f => f.c.x > .11, [.11, 1, 0], [.11, -1, 0], -92, [.1, .55]);
    s.bend(f => f.c.x < -.11, [-.11, 1, 0], [-.11, -1, 0], 92, [.55, 1]);
  });
  return s;
}

function cat() {
  const s = new Sheet(diamond);
  s.step({ title: 'Fold a triangle', fold: 'valley', text: 'Fold the corner nearest to you up to the far corner.' }, s => s.fold([1, 0], [-1, 0], 'valley'));
  s.step({ title: 'Fold the top down', fold: 'valley', text: 'Fold the top point down, both layers together. This is the flat top of the head.' }, s => s.fold([-1, .56], [1, .56], 'valley'));
  s.step({ title: 'Fold up the ears', fold: 'valley', text: 'Fold both side corners up so that they stick out above the head.' }, s => {
    s.fold(...ray(-.2, 0, 144), 'valley', { t: [0, .5] });
    const [a, b] = ray(.2, 0, 36); s.fold(b, a, 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Turn it over', view: FACE, text: 'The smooth side is the face. Draw eyes and a nose, and the cat is done.' }, s => s.turnOver());
  s.face = [[-.24, .3, .045], [.24, .3, .045], [0, .17, .03]];
  return s;
}

function dog() {
  const s = new Sheet(diamond);
  s.step({ title: 'Fold a triangle', fold: 'valley', text: 'Fold the far corner down to the corner nearest to you.' }, s => s.fold([-1, 0], [1, 0], 'valley'));
  s.step({ title: 'Fold down the ears', fold: 'valley', text: 'Fold both side corners down at a slant. Longer ears make a sleepier dog.' }, s => {
    const [a, b] = ray(-.42, 0, 217); s.fold(b, a, 'valley', { t: [0, .5] });
    s.fold(...ray(.42, 0, -37), 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Fold up the nose', fold: 'valley', text: 'Fold up the bottom point, only the front layer.' }, s => s.fold([1, -.7], [-1, -.7], 'valley', { pick: f => f.layer === 1 }));
  s.step({ title: 'Tuck in the chin', fold: 'mountain', view: FACE, text: 'Fold the other layer behind the head. Draw the eyes.' }, s => s.fold([1, -.7], [-1, -.7], 'mountain', { pick: f => f.layer === 0 }));
  s.face = [[-.22, -.3, .05], [.22, -.3, .05], [0, -.5, .055]];
  return s;
}

function cup() {
  const s = new Sheet(diamond), c = Math.SQRT2 - 1, y = 1 - c;
  s.step({ title: 'Fold a triangle', fold: 'valley', text: 'Fold the corner nearest to you up to the far corner.' }, s => s.fold([1, 0], [-1, 0], 'valley'));
  s.step({ title: 'Cross the corners', fold: 'valley', text: 'Fold the left corner to the opposite edge. The top of the flap must run level. Then do the same on the right.' }, s => {
    s.fold(...ray((c - 1) / 2, y / 2, 112.5), 'valley', { t: [0, .5] });
    const [a, b] = ray((1 - c) / 2, y / 2, 67.5); s.fold(b, a, 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Front flap down', fold: 'valley', text: 'Fold only the front layer of the top down and tuck it into the pocket.' }, s => s.fold([-1, y], [1, y], 'valley', { pick: f => f.layer === 1 }));
  s.step({ title: 'Back flap down', fold: 'mountain', view: FACE, text: 'Fold the other layer down behind the cup.' }, s => s.fold([-1, y], [1, y], 'mountain', { pick: f => f.layer === 0 }));
  const k = Math.tan(rad(22.5));
  s.step({ title: 'Open the cup', view: { rx: 0, yaw: 24, pitch: 26 }, text: 'Press the two sides gently together. The cup opens and holds water for a few minutes.',
    open: { width: q => c * c + q * k, angle: q => 1.15 * Math.min(1, Math.max(0, q / y)) } });
  return s;
}

function kabuto() {
  const s = new Sheet(diamond);
  s.step({ title: 'Fold a triangle', fold: 'valley', text: 'Fold the far corner down to the corner nearest to you.' }, s => s.fold([-1, 0], [1, 0], 'valley'));
  s.step({ title: 'Corners down', fold: 'valley', text: 'Fold both side corners down to the bottom point. You get a square.' }, s => {
    s.fold([-.5, -.5], [0, 0], 'valley', { t: [0, .5] });
    s.fold([0, 0], [.5, -.5], 'valley', { t: [.5, 1] });
  });
  s.step({ title: 'Flaps up', fold: 'valley', text: 'Fold both loose flaps up to the top point.' }, s => {
    s.fold([1, -.5], [-1, -.5], 'valley', { pick: f => f.layer >= 2 });
  });
  s.step({ title: 'Fold out the horns', fold: 'valley', text: 'Fold the tips outward so that they stick out past the edge. These are the horns of the helmet.' }, s => {
    const [c, e] = ray(0, -.5, 116);
    const low = Math.min(...s.steps.at(-1).faces.filter(f => f.ops.length).map(f => f.layer));      // only the flaps that were just folded up
    s.fold(e, c, 'valley', { t: [0, .5], pick: f => f.layer >= low && s.pts(f).every(p => p.x < 1e-4) });
    const [a, b] = ray(0, -.5, 64);
    s.fold(a, b, 'valley', { t: [.5, 1], pick: f => f.layer >= low && s.pts(f).every(p => p.x > -1e-4) });
  });
  s.step({ title: 'Fold up the brim', fold: 'valley', text: 'Fold the front layer of the bottom point up, just below the middle.' }, s => s.fold([1, -.6], [-1, -.6], 'valley', { pick: f => f.layer === 1 }));
  s.step({ title: 'Fold the brim again', fold: 'valley', text: 'Fold the strip up once more along the middle. It holds the helmet together.' }, s => {
    s.fold([1, -.5], [-1, -.5], 'valley', { pick: f => s.pts(f).some(p => p.y < -.501) && f.layer !== 0 });
  });
  s.step({ title: 'Close the back', fold: 'mountain', view: FACE, text: 'Fold the last point behind the helmet.' }, s => s.fold([1, -.5], [-1, -.5], 'mountain', { pick: f => f.layer === 0 }));
  s.step({ title: 'Open the helmet', view: { rx: 0, yaw: 24, pitch: 12 }, text: 'Pull the front and the back apart until it stands. Made from a newspaper page, it fits a child.',
    open: { width: q => Math.max(.001, -q), angle: () => 1 } });
  return s;
}

function demo(info, run, outline = rect(.75, .75)) { return new Sheet(outline).step(info, run); }

export const makers = {};                   // swan and crane are folded in creatures.js, which needs this file first
export const MODELS = [
  { id: 'swan', name: 'Swan', jp: '白鳥', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#f0eee9', back: '#aebccb', shine: 0.35, level: 'Medium', min: 10, sheet: '15 × 15 cm', pattern: 'plain', make: () => makers.swan(), about: 'Stands on its own. Good as a place card.' },
  { id: 'kabuto', name: 'Samurai helmet', jp: '兜', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#59647c', back: '#d9dbe0', shine: 0.7, level: 'Medium', min: 8, sheet: '24 × 24 cm', pattern: 'waves', make: kabuto, about: 'Folded in Japan for Children’s Day on 5 May.' },
  { id: 'crane', name: 'Crane', jp: '折鶴', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#d8bd86', back: '#f0eee9', shine: 0.75, level: 'Hard', min: 20, sheet: '15 × 15 cm', pattern: 'hemp', make: () => makers.crane(), about: 'The classic. A thousand of them stand for a wish.' },
  { id: 'cat', name: 'Cat', jp: '猫', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#777883', back: '#c9cad0', shine: 0.7, level: 'Easy', min: 3, sheet: '15 × 15 cm', pattern: 'plain', make: cat, about: 'Four steps. A good first model for children.' },
  { id: 'plane', name: 'Dart', jp: '紙飛行機', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#d3d7de', back: '#eceef1', shine: 0.75, level: 'Easy', min: 4, sheet: 'A4', pattern: 'plain', make: plane, about: 'Flies fast and straight. Use normal printer paper.' },
  { id: 'cup', name: 'Cup', jp: 'コップ', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#d3a18d', back: '#f1e4dc', shine: 0.7, level: 'Easy', min: 3, sheet: '20 × 20 cm', pattern: 'dots', make: cup, about: 'You can drink from it if the paper is clean.' },
  { id: 'dog', name: 'Dog', jp: '犬', bg: '#0b0b0d', ink: '#f3f2ef', paper: '#c8b08c', back: '#f2ece2', shine: 0.6, level: 'Easy', min: 3, sheet: '15 × 15 cm', pattern: 'plain', make: dog, about: 'Change the ears and you get another breed.' },
];

const sq = .75;
export const FOLDS = [
  { id: 'valley', name: 'Valley fold', jp: '谷折り', line: 'Dashed line', text: 'Fold the paper towards you. The crease lies at the bottom, like a valley between two slopes.', tip: 'Line up the edges first, then press from the middle outwards.', make: () => demo({}, s => s.fold([sq, 0], [-sq, 0], 'valley')), t: .3 },
  { id: 'mountain', name: 'Mountain fold', jp: '山折り', line: 'Dash and dot line', text: 'Fold the paper away from you. The crease stands up, like the ridge of a mountain.', tip: 'Easier: turn the paper over and make a valley fold.', make: () => demo({}, s => s.fold([sq, 0], [-sq, 0], 'mountain')), t: .3 },
  { id: 'pleat', name: 'Pleat', jp: '段折り', line: 'One of each, side by side', text: 'A mountain fold and a valley fold next to each other. The paper makes a small step.', tip: 'Make the valley fold first, then fold the flap back.', make: () => demo({}, s => { s.fold([sq, .1], [-sq, .1], 'valley', { t: [0, .5] }); s.fold([-sq, .35], [sq, .35], 'valley', { t: [.5, 1], pick: f => f.layer > 0 }); }), t: .72 },
  { id: 'reverse', name: 'Reverse fold', jp: '中割り折り', line: 'Fold line on both layers', text: 'A point of two layers is opened a little, pushed in between its own layers and closed again. Heads, necks and tails are made this way.', tip: 'Crease the line both ways first. Then the point turns almost by itself.', make: () => demo({}, s => makers.turn(s)), t: .62 },
  { id: 'squash', name: 'Squash fold', jp: 'つぶし折り', line: 'Dashed line across the flap', text: 'A flap of two layers is lifted, opened and pressed flat. Its edge lands on the crease it hangs on. Many flowers, houses and stars need it.', tip: 'Let the flap stand straight up first. Then open it with a finger and press the edge down.', make: () => demo({}, s => makers.squash(s)), t: .5 },
  { id: 'kite', name: 'Kite base', jp: '凧折り', line: 'Two valley folds', text: 'Two edges that meet in one corner are folded to the middle line. Many birds start this way.', tip: 'Leave a hair of space at the middle, so the next fold stays clean.', make: () => demo({}, s => { s.fold(...ray(0, 1, -67.5), 'valley', { t: [0, .5] }); s.fold([-Math.tan(rad(22.5)), 0], [0, 1], 'valley', { t: [.5, 1] }); }, diamond), t: .72 },
  { id: 'blintz', name: 'Cushion base', jp: '座布団折り', line: 'Four valley folds', text: 'All four corners are folded to the centre. The square gets half as big in area and twice as thick.', tip: 'Crease both diagonals first to find the centre.', make: () => demo({}, s => { const c = [[0, sq], [sq, 0], [0, -sq], [-sq, 0]]; c.forEach((p, i) => s.fold(p, c[(i + 1) % 4], 'valley', { t: [i / 4, (i + 1) / 4] })); }), t: .62 },
];
export { TABLE };
