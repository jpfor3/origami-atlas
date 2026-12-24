// Folds the classic models with the editor's own steps and writes them to classics.js.   node tools/make-classics.mjs
import fs from 'fs'; import path from 'path';
import { Vector3 } from 'three';
import { build, box, parts, twin, line, clean } from '../custom.js'; import { points } from '../reverse.js'; import { squashes } from '../open.js'; import { steps, MODS } from '../mods.js';
const rad = d => d * Math.PI / 180, T = Math.tan(rad(22.5)), r6 = v => Math.round(v * 1e6) / 1e6;
export function paper(shape) {
  const d = { v: 1, name: 'x', shape, bg: 0, print: 'plain', steps: [] }, L = { d, sheet: () => build({ ...d, open: true }),
    op(title, text, op, ps) { d.steps.push({ title, text, op }); try { L.sheet(); } catch (e) { d.steps.pop(); if (op.both) { const s = L.sheet(), p = ps[op.part], o = twin(s, op, p), one = build({ ...d, open: true, steps: [...d.steps, { op: { ...op, both: false } }] }), sh = P => P.map(p => p.area.toFixed(3) + '@' + p.c.map(x => x.toFixed(2)) + ' L' + p.layers).join(' | '); throw Error(title + ': ' + e.message + ' from ' + sh([p]) + ' to ' + sh(parts(one, o.a, o.b, op.dir))); } throw Error(title + ': ' + e.message); } return L; },
    base(id) { d.steps.push(...steps(MODS.find(m => m.id === id), d)); return L; },
    crease(title, text, lines, dir = 'valley') { return L.op(title, text, { k: 'many', dir, back: true, lines: lines.map(([a, b, m]) => ({ a, b, ...(m ? { m: true } : {}) })) }); },
    // fold g onto t, or along a line { a, b }. which: 'all' layers, 'top' only the outermost piece, or a test
    fold(title, text, how, { which = 'all', dir = 'valley', both, deg = 180 } = {}) {
      const l = Array.isArray(how[0]) ? how.length === 3 ? { a: how[0], b: how[1] } : line(...how) : how, ps = parts(L.sheet(), l.a, l.b, dir); if (!ps.length) throw Error(title + ': nothing to fold');
      const part = which === 'all' ? 0 : which === 'top' ? ps.reduce((m, p, i) => p.area < ps[m].area - 1e-3 ? i : m, 0) : ps.findIndex(which); if (part < 0) throw Error(title + ': ' + ps.map(p => p.area.toFixed(3) + '@' + p.c.map(x => x.toFixed(2)) + ' L' + p.layers).join(' | '));
      return L.op(title, text, { k: 'fold', a: l.a, b: l.b, dir, part, deg, ...(both ? { both: true } : {}) }, ps);
    },
    // reverse the point whose tip is at tip, along the crease through p at this angle
    reverse(title, text, p, angle, tip, inside = true) {
      const q = [p[0] + Math.cos(rad(angle)), p[1] + Math.sin(rad(angle))], left = (q[0] - p[0]) * (tip[1] - p[1]) - (q[1] - p[1]) * (tip[0] - p[0]) > 0, [a, b] = left ? [p, q] : [q, p], ps = points(L.sheet(), a, b);
      const part = ps.findIndex(o => o.inside === inside && o.polys.some(P => P.some(v => Math.hypot(v.x - tip[0], v.y - tip[1]) < .01))); if (part < 0) throw Error(title + ': no such point, ' + ps.length + ' others');
      return L.op(title, text, { k: 'reverse', a, b, part });
    },
    // squash the flap whose corner is at g, so that this corner lands on t
    squash(title, text, g, t) { const l = line(g, t), ps = squashes(L.sheet(), l.a, l.b), hit = ps.map(o => o.polys.some(P => P.some(v => Math.hypot(v.x - g[0], v.y - g[1]) < .01))), part = hit.lastIndexOf(true); if (part < 0) throw Error(title + ': nothing to squash, ' + ps.length + ' others'); return L.op(title, text, { k: 'squash', a: l.a, b: l.b, dir: 'valley', part }); },
    open(title, text) { return L.op(title, text, { k: 'open' }); }, pull(title, text) { return L.op(title, text, { k: 'pull' }); },
    // an eye at a place of the finished, flat model
    eye(x, y, r, kind = 'dot') {
      const s = L.sheet(), f = s.cur.filter(f => { const W = s.pts(f); let a = 0, b = 0; W.forEach((p, i) => { const q = W[(i + 1) % W.length], k = (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x); if (k > -1e-9) a++; if (k < 1e-9) b++; }); return a === W.length || b === W.length; }).sort((p, q) => q.layer - p.layer)[0]; if (!f) throw Error('eye beside the paper');
      const z = s.pts(f)[0].z, p = new Vector3(x, y, z).applyMatrix4(f.M.clone().invert()); (d.eyes ||= []).push({ p: [p.x, p.y].map(v => Math.round(v * 1e4) / 1e4), side: f.up ? 1 : -1, r, kind }); return L;
    },
    turn: () => L.op('Turn the paper over', 'Flip it from left to right.', { k: 'turn' }),
    spin: deg => L.op('Turn the paper', `Turn it ${Math.abs(deg) === 180 ? 'upside down' : Math.abs(deg) + '° to the ' + (deg > 0 ? 'left' : 'right')}.`, { k: 'rotate', deg }),
    stand(tip, roll = 0) { d.stand = [tip, roll]; return L; }, eyes(...list) { d.eyes = list.map(([x, y, side, r, kind = 'dot']) => ({ p: [x, y], side, r, kind })); return L; } };
  return L;
}
// Lines through a point: the paper to the right of it moves (R), or everything below or above a height
const R = (x, y, deg) => [[x + Math.cos(rad(deg)), y + Math.sin(rad(deg))], [x, y], 0], below = y => [[1, y], [-1, y], 0], above = y => [[-1, y], [1, y], 0], through = (p, q) => [p, q, 0], beyond = x => [[x, 1], [x, -1], 0];
export const MADE = {
  heart: () => paper('diamond')
    .crease('Crease both diagonals', 'Fold corner to corner, both ways, and open the paper again.', [[[0, 1], [0, -1]], [[1, 0], [-1, 0]]])
    .fold('Top corner to the middle', 'Fold the top corner down to the middle of the paper.', [[0, 1], [0, 0]])
    .fold('Bottom corner to the top', 'Fold the bottom corner up to the top edge.', [[0, -1], [0, .5]])
    .fold('Fold up both sides', 'Fold the right half of the lower edge up to the middle line, then the left half.', R(0, -.25, 45), { both: true })
    .fold('Round the top', 'Fold both upper points behind, both the same amount.', above(.62), { dir: 'mountain' })
    .fold('Round the sides', 'Fold the outer points behind as well.', beyond(.62), { dir: 'mountain', both: true }).stand(-8),
  fox: () => paper('diamond')
    .fold('Fold a triangle', 'Fold the top corner down to the bottom corner.', [[0, 1], [0, -1]])
    .fold('Corners down', 'Fold both side corners down to the bottom point.', [[1, 0], [0, -1]], { both: true })
    .fold('Fold up the ears', 'Fold both loose points up at a slant. The crease ends exactly at the outer corner.', through([.5, -.5], [0, -.3]), { which: 'top', both: true })
    .fold('White nose', 'Fold up the lowest point, only the front layer.', [[0, -1], [0, -.6]], { which: 'top' })
    .fold('Flatten the head', 'Fold the top point behind, between the ears.', above(-.12), { dir: 'mountain', which: 'top' })
    .eye(.17, -.42, .035).eye(-.17, -.42, .035).stand(-8),
  rabbit: () => paper('diamond')
    .fold('Fold a triangle', 'Fold the bottom corner up to the top corner.', [[0, -1], [0, 1]])
    .fold('Fold up a strip', 'Fold the long edge up, both layers together. This strip makes the ears.', [[0, 0], [0, .24]])
    .fold('Fold down the top', 'Fold the top point down to the strip.', [[0, 1], [0, .3]])
    .fold('Fold up the ears', 'Fold the right half of the lower edge up to the middle line, then the left half.', R(0, .12, 45), { both: true })
    .turn()
    .fold('Small chin', 'Fold the lowest point behind.', below(.22), { dir: 'mountain' })
    .eye(.16, .45, .032).eye(-.16, .45, .032).stand(-8),
  tulip: () => paper('diamond')
    .fold('Fold a triangle', 'Fold the bottom corner up to the top corner.', [[0, -1], [0, 1]])
    .fold('Fold up the petals', 'Fold both side corners up at a slant. All three points show at the top.', [[1, 0], [.42, .82]], { both: true })
    .stand(-8),
  hat: () => paper('a4')
    .fold('Fold it in half', 'Fold the top edge down to the bottom edge.', [[0, .877], [0, -.877]])
    .fold('Corners to the middle', 'Fold both upper corners down to the middle line.', [[.62, 0], [0, -.62]], { both: true })
    .fold('Front brim', 'Fold the lower strip up, only the front layer.', below(-.62), { which: 'top' })
    .fold('Back brim', 'Fold the other strip up behind. Open the hat from below and put it on. A newspaper page fits a head.', below(-.62), { dir: 'mountain' }).stand(-8),
  shirt: () => paper('strip')
    .fold('Fold the doors', 'Fold both long edges to the middle line.', [[.44, 0], [0, 0]], { both: true })
    .fold('Fold out the sleeves', 'At the top, fold both inner corners outward at a slant, until they stick out past the edge.', through([0, .42], [.215, .88]), { which: 'top', both: true })
    .turn()
    .fold('Fold the collar strip', 'Fold a narrow strip up at the bottom edge.', [[0, -.88], [0, -.7]])
    .turn()
    .fold('Fold the collar', 'Fold both lower corners to the middle line, a little above the edge.', [[.22, -.79], [0, -.62]], { both: true })
    .fold('Close the shirt', 'Fold the sleeve end down over the front and push its edge under the collar.', [[0, .88], [0, -.68]]).stand(-8, 180),
  tree: () => paper('diamond')
    .fold('Fold a kite', 'Fold both upper edges to the middle line.', through([0, 1], [T, 0]), { both: true })
    .fold('Flat bottom', 'Fold the bottom point behind, along the lower edge of the flaps.', below(1 - Math.SQRT2), { which: 'top', dir: 'mountain' })
    .turn()
    .fold('Fold the top down', 'Fold the top down, a little above the middle.', above(.12))
    .fold('And up again', 'Fold the point up again a little lower. This makes the first step of the tree.', below(-.02), { which: 'top' })
    .fold('Once more down', 'Fold the top down again, halfway up the point.', above(.4), { which: 'top' })
    .fold('And up once more', 'Fold it up again a little lower. This is the second step.', below(.3), { which: 'top' })
    .turn().stand(-8),
  butterfly: () => paper('square').base('bomb').spin(180)
    .fold('Fold down the wings', 'Fold both upper corners of the front layer down. The creases start in the middle of the top edge.', through([0, 0], [Math.cos(rad(-38)), Math.sin(rad(-38))]), { which: 'top', both: true })
    .turn()
    .fold('Shape the body', 'Fold the butterfly in half and open it again, so that the wings stand up a little.', beyond(0), { deg: 60, both: true }).stand(-72),
  frog: () => paper('strip').base('arrow')
    .fold('Front legs', 'Fold both tips of the top layer up at a slant, so that they stick out.', through([.44 * Math.cos(rad(26)), .44 * Math.sin(rad(26))], [0, 0]), { which: 'top', both: true })
    .fold('Slim the body', 'Fold both long edges in at a slant. The creases start at the corners of the arrow.', through([.44, 0], [.21, -.88]), { both: true })
    .fold('Hind legs', 'Fold the lower corners of these flaps out again until they stick out.', through([.21, -.88], [.225, -.45]), { which: 'top', both: true })
    .fold('Fold the spring', 'Fold the lower end up.', below(-.36))
    .fold('Fold it back', 'Fold the end down again, so that the hind legs stick out below. This zigzag is the spring.', above(-.13), { which: 'top' })
    .turn().eye(.11, .22, .035, 'round').eye(-.11, .22, .035, 'round').stand(-62),
  box: () => paper('diamond').base('box').stand(-90),
  boat: () => { const ear = [[0, 0], [.62, -.62], 0], small = p => p.area < .04, y = -.62 * Math.SQRT1_2; return paper('a4')
    .fold('Fold it in half', 'Fold the top edge down to the bottom edge.', [[0, .877], [0, -.877]])
    .fold('Corners to the middle', 'Fold both upper corners down to the middle line.', [[.62, 0], [0, -.62]], { both: true })
    .fold('Front brim', 'Fold the lower strip up, only the front layer.', below(-.62), { which: 'top' })
    .fold('Tuck the corners', 'Fold the two small corners that stick out around to the back.', ear, { which: small, dir: 'mountain', both: true })
    .fold('Back brim', 'Fold the other strip up behind.', below(-.62), { dir: 'mountain' })
    .fold('Tuck these corners too', 'Fold the two small corners that stick out to the front. Now you have a hat.', ear, { which: small, both: true })
    .open('Open the hat', 'Open the hat from below. Bring its left and right corner together and press it flat. You get a square.')
    .fold('Front corner up', 'Fold the lower corner up to the top, only the front half.', below(y), { which: 'top' })
    .fold('Back corner up', 'Fold the other half up behind. You get a triangle.', below(y), { dir: 'mountain' })
    .open('Open it once more', 'Open the triangle from below and press it flat the other way, like the hat before.')
    .pull('Pull it into a boat', 'Hold the two loose points at the top and pull them gently apart. The hull opens and the middle point becomes the sail.').stand(0); },
  house: () => paper('square')
    .fold('Fold it in half', 'Fold the top edge down to the bottom edge.', [[0, .72], [0, -.72]])
    .fold('Fold the doors', 'Fold the left and right edge to the middle.', [[.72, 0], [0, 0]], { both: true })
    .squash('Open the first roof', 'Open the right door a little, put a finger in and press its upper corner flat. The inner corner lands on the outer edge and a small roof appears. This is a squash fold.', [0, 0], [.36, -.36])
    .squash('Open the second roof', 'Do the same with the left door.', [0, 0], [-.36, -.36]).stand(-8),
  // After the video "Origami Easy Dragon" (How To Make Origami): bird base, the same points become neck, tail, wings and feet.
  // The video also sinks the point on the back and slims the neck; here that point stays as a ridge.
  wyvern: () => {
    const at = (p, l, a) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))], mid = [0, -.3], tail = 8, neck = 130, tip = at(mid, .7, tail), way = tail + 191;
    const slim = [tip, at(tip, 1, way), 0], q = at(at(tip, .6, way), .03, way - 90), foot = [at(q, 1, way), q, 0], head = at(mid, .49, neck), horn = at(head, .085, 212), wing = [[-Math.cos(rad(21)), -.17 - Math.sin(rad(21))], [Math.cos(rad(21)), -.17 + Math.sin(rad(21))], 0];
    const edge = p => p.layers <= 4 && p.area < .2 && p.c[0] > 0, small = p => p.layers <= 4 && p.area > .003 && p.area < .12 && p.c[0] > 0 && p.c[1] < 0, flap = p => p.layers === 2 && p.area > .1;
    return paper('diamond').base('bird')
      .reverse('Fold out the tail', 'Take the right leg and push it up between the layers, until it points out to the side, almost level.', mid, (tail - 90) / 2, [0, -1])
      .reverse('Fold up the neck', 'Push the left leg up between the layers as well, but steeper. This is the neck.', mid, (neck + 270) / 2, [0, -1])
      .fold('Slim the tail', 'Fold the lower edge of the tail up to its upper edge, only the front half. The corner at the body comes along.', slim, { which: edge })
      .fold('First hind foot', 'Fold that corner down again, a little further up. It sticks out below the body as a foot.', foot, { which: small })
      .fold('Slim the other side', 'Fold the lower edge of the tail up on the back as well.', slim, { which: edge, dir: 'mountain' })
      .fold('Second hind foot', 'Fold the corner on the back down again. The two front feet are already there, below the neck.', foot, { which: small, dir: 'mountain' })
      .reverse('Fold the head', 'Push the end of the neck forward and down between its layers.', head, (neck + 212) / 2, at(head, .21, neck))
      .reverse('Pull up the horn', 'Push the tip of the head back up between the layers. It points backwards and becomes the horn.', horn, (212 + 46) / 2, at(horn, .125, 212))
      .fold('First wing', 'Fold the front wing down along a slanted line, until it stands out to the side. The slant makes it sweep back.', wing, { which: flap, deg: 68 })
      .fold('Second wing', 'Fold the other wing out on the back in the same way. Spread the feet a little, and the dragon stands.', wing, { which: flap, dir: 'mountain', deg: 68 }).stand(0);
  },
  bird: () => paper('diamond').base('bird')
    .reverse('Raise the neck', 'Take the right leg and push it up between the layers.', [0, -.30], -20, [0, -1])
    .reverse('Raise the tail', 'Do the same with the left leg.', [0, -.30], 200, [0, -1])
    .reverse('Fold the head', 'Push the tip of the neck down between its layers. This is the head.', [.309, .068], 15, [.45, .236])
    .fold('First wing', 'Fold the front wing down until it stands straight out to the side.', above(-.05), { which: p => p.layers === 2, deg: 90 })
    .fold('Second wing', 'Fold the other wing down on the back. Hold the chest, pull the tail, and the wings flap.', above(-.05), { which: p => p.layers === 2, dir: 'mountain', deg: 90 }).stand(0),
};
export { T, R, below, above };
// What the library shows. view: how the finished model is first seen [turned, seen from above]
export const INFO = {
  wyvern: { name: 'Winged dragon', jp: '飛竜', level: 'Expert', min: 30, sheet: '21 × 21 cm', about: 'Four feet, a horn and a pair of swept wings.', view: [-20, 16] },
  bird: { name: 'Flapping bird', jp: '羽ばたく鳥', level: 'Hard', min: 15, sheet: '15 × 15 cm', about: 'Pull the tail and the wings flap.', view: [54, 32] },
  frog: { name: 'Jumping frog', jp: '跳ねる蛙', level: 'Medium', min: 8, sheet: '15 × 7.5 cm', about: 'Press on its back, let go, and it jumps.', view: [-28, 26] },
  butterfly: { name: 'Butterfly', jp: '蝶', level: 'Medium', min: 6, sheet: '15 × 15 cm', about: 'Looks good on a gift or on a window.', view: [-18, 42], pattern: 'dots' },
  boat: { name: 'Paper boat', jp: '紙の船', level: 'Medium', min: 8, sheet: 'A4', about: 'It really floats, for a while.', view: [24, 16] },
  box: { name: 'Masu box', jp: '枡', level: 'Medium', min: 10, sheet: '15 × 15 cm', about: 'Make a second one a little smaller and you have a lid.', view: [32, 34], pattern: 'waves' },
  house: { name: 'House', jp: '家', level: 'Easy', min: 4, sheet: '15 × 15 cm', about: 'Draw windows and a door on it.', view: [16, 8] },
  heart: { name: 'Heart', jp: 'ハート', level: 'Easy', min: 5, sheet: '15 × 15 cm', about: 'Write something inside before you fold it.', view: [18, 8] },
  fox: { name: 'Fox', jp: '狐', level: 'Easy', min: 4, sheet: '15 × 15 cm', about: 'A face with two tall ears.', view: [18, 8] },
  rabbit: { name: 'Rabbit', jp: '兎', level: 'Easy', min: 5, sheet: '15 × 15 cm', about: 'The ears are one long strip, folded to a point.', view: [18, 8] },
  tulip: { name: 'Tulip', jp: 'チューリップ', level: 'Easy', min: 2, sheet: '15 × 15 cm', about: 'Two steps. The fastest flower there is.', view: [18, 8] },
  hat: { name: 'Paper hat', jp: '紙の帽子', level: 'Easy', min: 3, sheet: 'A4 or a newspaper page', about: 'From a newspaper page it fits a head.', view: [24, 10] },
  shirt: { name: 'Shirt', jp: 'シャツ', level: 'Medium', min: 6, sheet: '20 × 10 cm', about: 'Also works with a banknote.', view: [14, 6], pattern: 'waves' },
  tree: { name: 'Fir tree', jp: 'もみの木', level: 'Easy', min: 5, sheet: '15 × 15 cm', about: 'Three steps of branches from one square.', view: [18, 8] },
};
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const rows = Object.entries(INFO).map(([id, i]) => { const d = MADE[id]().d; d.name = i.name; return '  ' + JSON.stringify({ id, pattern: 'plain', ...i, data: clean(d) }); });
  fs.writeFileSync(path.join(import.meta.dirname, '../classics.js'), `// Classic models, folded with the steps of the editor. Written by tools/make-classics.mjs, do not edit by hand.
import { build } from './custom.js';
const view = (s, [yaw, pitch]) => { Object.assign(s.steps.at(-1).view, { yaw, pitch }); return s; };
export const CLASSICS = [
${rows.join(',\n')},
].map(({ data, view: v, ...m }) => ({ bg: '#0b0b0d', ink: '#f3f2ef', ...m, given: data.eyes, source: data, make: () => view(build(data), v) }));
`);
  console.log(rows.length + ' models written');
}
