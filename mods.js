// Ready-made folds for the editor: creases, folds and bases that many models share.
// Lines are given on a sheet with half width W and half height H around its middle; the paper left of a -> b moves.
import { V } from './folds.js';
import { box, flat, build } from './custom.js';
const left = x => (W, H) => [[x * W, -H], [x * W, H]], right = x => (W, H) => [[x * W, H], [x * W, -H]];
const low = y => (W, H) => [[W, y * H], [-W, y * H]], high = y => (W, H) => [[-W, y * H], [W, y * H]];
const inv = f => Object.assign((W, H) => f(W, H), { m: true });                       // folded the other way
const slope = d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)];
const eighths = f => [1, 2, 3, 4, 5, 6, 7].map(i => i < 4 ? f[0](i / 4 - 1) : f[1](i / 4 - 1));
const cross = [left(0), low(0)], diag = [(W, H) => [[-W, -H], [W, H]], (W, H) => [[W, -H], [-W, H]]];
// group, name, text, lines; turns: how many quarter turns give something new; square: only for square paper; any: for every shape
export const MODS = [
  { id: 'cross', group: 'Creases', name: 'Cross', any: true, lines: cross, turns: 1, text: 'Crease the middle in both directions.' },
  { id: 'diagonals', group: 'Creases', name: 'Diagonals', square: true, lines: diag, turns: 1, text: 'Crease from corner to corner, both ways.' },
  { id: 'star', group: 'Creases', name: 'Star', square: true, lines: [...cross, ...diag], turns: 1, text: 'Crease the middle in both directions, then both diagonals.' },
  { id: 'thirds', group: 'Creases', name: 'Thirds', lines: [left(-1 / 3), right(1 / 3)], turns: 2, text: 'Divide the paper into three equal strips.' },
  { id: 'quarters', group: 'Creases', name: 'Quarters', lines: [left(0), left(-.5), right(.5)], turns: 2, text: 'Crease the middle, then fold both edges to it. You get four equal strips.' },
  { id: 'grid4', group: 'Creases', name: 'Grid of 4', lines: [left(0), left(-.5), right(.5), low(0), low(-.5), high(.5)], turns: 1, text: 'Divide the paper into four equal strips in both directions.' },
  { id: 'grid8', group: 'Creases', name: 'Grid of 8', lines: [...eighths([left, right]), ...eighths([low, high])], turns: 1, text: 'Divide the paper into eight equal strips in both directions.' },
  { id: 'half', group: 'Folds', name: 'In half', any: true, lines: [low(0)], turns: 4, text: 'Fold one edge onto the opposite edge.' },
  { id: 'doors', group: 'Folds', name: 'Doors', lines: [left(-.5), right(.5)], turns: 2, text: 'Fold two opposite edges to the middle, like a pair of doors.' },
  { id: 'kite', group: 'Folds', name: 'Kite', square: true, turns: 4, text: 'Fold the two edges beside one corner to the diagonal.',
    lines: [(W, H) => { const d = slope(22.5); return [[-W + d[0], -H + d[1]], [-W, -H]]; }, (W, H) => { const d = slope(67.5); return [[-W, -H], [-W + d[0], -H + d[1]]]; }] },
  { id: 'blintz', group: 'Folds', name: 'Four corners', square: true, turns: 1, text: 'Fold all four corners to the middle.',
    lines: [(W, H) => [[0, -H], [-W, 0]], (W, H) => [[W, 0], [0, -H]], (W, H) => [[0, H], [W, 0]], (W, H) => [[-W, 0], [0, H]]] },
  { id: 'nose', group: 'Folds', name: 'Point', turns: 4, text: 'Fold two neighbouring corners to the middle line. This makes a point, as on a paper plane.',
    lines: [(W, H) => [[-W, H - W], [0, H]], (W, H) => [[0, H], [W, H - W]]] },
  { id: 'letter', group: 'Folds', name: 'Letter', lines: [left(-1 / 3), right(1 / 3)], turns: 4, text: 'Fold one third over the middle, then the other third on top.' },
  { id: 'zigzag', group: 'Folds', name: 'Zigzag', lines: [left(-.5), inv(left(0)), left(.5)], turns: 4, text: 'Fold four equal strips, each the other way than the one before.' },
  { id: 'roll', group: 'Folds', name: 'Rolled edge', lines: [low(-.75), low(-.5)], turns: 4, text: 'Fold a narrow strip at one edge, then roll it over once more.' },
  { id: 'square', group: 'Bases', name: 'Square base', square: true, base: 'diamond', turns: 1, text: 'The start of the crane, the frog and many flowers. The open corners point down.' },
  { id: 'fish', group: 'Bases', name: 'Fish base', square: true, base: 'diamond', one: true, turns: 1, text: 'A long diamond with two small fins. The start of fish, birds and dragons.' },
  { id: 'bird', group: 'Bases', name: 'Bird base', square: true, base: 'diamond', one: true, turns: 1, text: 'Four long points: two wings and two legs. The start of the crane.' },
  { id: 'arrow', group: 'Bases', name: 'Arrow end', base: 'rect', on: 'strip', one: true, turns: 1, text: 'A waterbomb base at the top of a long sheet. The start of the jumping frog.' },
  { id: 'box', group: 'Bases', name: 'Open box', square: true, base: 'diamond', one: true, turns: 1, text: 'A square box with double walls. Fold two, one a little smaller, and you have a box with a lid.',
    draw: '<polygon class="b" points="-.8,-.3 0,-.62 .8,-.3 0,.05"/><polygon class="a" points="-.8,-.3 0,.05 0,.65 -.8,.25"/><polygon class="a" points=".8,-.3 0,.05 0,.65 .8,.25"/>' },
  { id: 'open', group: 'Opening', name: 'Open and flatten', any: true, one: true, turns: 1, op: { k: 'open' }, text: 'Open a pocket at the bottom, bring its left and right end together and press it flat. A hat becomes a square. The point has to look up.',
    draw: '<polygon class="b" points="0,-.75 -.72,.12 0,.42 .72,.12"/><polygon class="a" points="0,-.75 -.72,.12 0,.75 .72,.12" opacity=".75"/><path d="M0 -.75L0 .75"/>' },
  { id: 'pull', group: 'Opening', name: 'Pull to a boat', any: true, one: true, turns: 1, op: { k: 'pull' }, text: 'The last move of the paper boat. Hold the two loose points and pull them apart.',
    draw: '<polygon class="b" points="0,-.6 -.34,.1 .34,.1"/><polygon class="a" points="-.9,-.2 0,.1 .9,-.2 .45,.5 -.45,.5"/>' },
  { id: 'bomb', group: 'Bases', name: 'Waterbomb base', square: true, base: 'rect', turns: 1, text: 'A triangle with four loose tips. The start of the water bomb and many animals.' },
];

// How the paper lies: a rectangle, a square on its corner, or something else
function frame(s) {
  const F = flat(s), b = box(s), c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], w = (b.x1 - b.x0) / 2, h = (b.y1 - b.y0) / 2;
  const on = (x, y) => F.some(({ pts }) => { let n = 0, p = 0; pts.forEach((a, i) => { const q = pts[(i + 1) % pts.length], k = (q.x - a.x) * (y - a.y) - (q.y - a.y) * (x - a.x); if (k > -1e-6) p++; if (k < 1e-6) n++; }); return p === pts.length || n === pts.length; });
  const all = to => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const [x, y] = to(i / 4.001, j / 4.001); if (!on(c[0] + x, c[1] + y)) return false; } return true; };
  const even = Math.abs(w - h) < 1e-4;
  if (all((i, j) => [i * w, j * h])) return { kind: 'rect', c, w, h, turn: 0, square: even };
  if (even && all((i, j) => [(i - j) * w / 2, (i + j) * w / 2])) return { kind: 'diamond', c, w: w * Math.SQRT1_2, h: w * Math.SQRT1_2, turn: 45, square: true };
  return { kind: '', c, w, h, turn: 0, square: false };
}
const r8 = v => Math.round(v * 1e8) / 1e8;
function place(f, lines, turn) {
  const [W, H] = turn % 2 ? [f.h, f.w] : [f.w, f.h], [x, y] = slope(f.turn + turn * 90);
  return lines.map(l => ({ ...Object.fromEntries(l(W, H).map((p, i) => ['ab'[i], [r8(f.c[0] + p[0] * x - p[1] * y), r8(f.c[1] + p[0] * y + p[1] * x)]])), ...(l.m ? { m: true } : {}) }));
}
// The steps of a ready-made fold on the paper as it lies now. Throws when it does not fit.
export function steps(mod, data, { turn = 0, dir = 'valley', back = false } = {}) {
  let s = build({ ...data, open: true }), f = frame(s); const out = [], away = dir === 'mountain' ? ' Fold away from you, behind the paper.' : '';
  const put = (title, text, op) => { out.push({ title, text, op }); s = build({ ...data, open: true, steps: [...data.steps, ...out] }); };
  if (s.standing) throw Error('The paper already stands up.');
  if ((!mod.any && !f.kind) || (mod.square && !f.square)) throw Error('This needs other paper.');
  if (data.steps.length + (mod.id === 'bird' ? 6 : mod.id === 'box' ? 7 : mod.base ? 3 : 1) > 60) throw Error('The model is too long.');
  if (mod.one && dir !== 'valley') throw Error('This base folds towards you.');
  if (mod.op) { put(...(mod.id === 'open' ? ['Open and flatten', 'Open the paper from below. Bring the left and right corner together and press it flat, so that you get a square.'] : ['Pull it into a boat', 'Hold the two loose points at the top and pull them gently apart. The hull opens and the middle point becomes the sail.']), mod.op); return out; }
  if (mod.base) {
    if (new Set(s.cur.map(x => x.layer)).size > 1) throw Error('This needs a sheet without folds.');
    if (f.kind !== mod.base) { put('Turn the paper', 'Turn it 45° to the left.', { k: 'rotate', deg: 45 }); f = frame(s); }
    const [x, y] = f.c, L = (a, b, m) => ({ a: [r8(x + a[0]), r8(y + a[1])], b: [r8(x + b[0]), r8(y + b[1])], ...(m ? { m: true } : {}) });
    const crease = (text, lines) => put('Make the creases', text + ' Open the paper after each fold.', { k: 'many', dir, back: true, lines });
    if (mod.id === 'fish') { const T = Math.tan(Math.PI / 8) * f.w * Math.SQRT2, R = f.w * Math.SQRT2; crease('Fold all four edges to the upright middle line, one after the other.', [L([0, R], [T, 0]), L([-T, 0], [0, R]), L([T, 0], [0, -R]), L([0, -R], [-T, 0])]); put('Pinch the fins', 'Bring all four edges to the middle at once. Pinch the side corners together and lay both of them down. This is the fish base.', { k: 'fish' }); return out; }
    if (mod.id === 'box') {
      const u = f.w * Math.SQRT2 / 4, all = h => [L([-2, h], [2, h]), L([h, 2], [h, -2]), L([2, -h], [-2, -h]), L([-h, -2], [-h, 2])];
      crease('Fold all four corners to the middle.', all(2 * u)); crease('Fold each corner to the nearest crease, and then to the farthest one.', [...all(3 * u), ...all(u)]);
      put('Two corners to the middle', 'Fold the left and right corner to the middle and leave them there.', { k: 'many', dir, lines: [all(2 * u)[1], all(2 * u)[3]] });
      put('Raise the sides', 'Stand the left and right side up. These are the first two walls.', { k: 'box', part: 'sides' });
      put('Build the back wall', 'Lift the upper end. The creases in the corners fold inward by themselves. Lay the point over the edge and press it to the floor of the box.', { k: 'box', part: 'top' });
      put('Build the front wall', 'Do the same with the lower end.', { k: 'box', part: 'bottom' }); return out;
    }
    if (mod.id === 'arrow') {
      const low = f.h - 2 * f.w; if (low < .02 - f.h) throw Error('This needs a longer sheet.'); const c = f.h - f.w;
      crease('Work on the square at the top. Fold its two diagonals and its lower edge towards you, and its level middle line behind.', [L([-1, c - 1], [1, c + 1]), L([1, c - 1], [-1, c + 1]), L([1, low], [-1, low]), L([1, c], [-1, c], true)]);
      put('Collapse the top', 'Bring the left and right side of the square together and lay the top edge over them. You get an arrow.', { k: 'collapse', dir, end: true }); return out;
    }
    if (mod.id === 'bird') {
      crease('Fold the two slanting lines and the upright line towards you, and the level line behind.', [L([-1, -1], [1, 1]), L([1, -1], [-1, 1]), L([0, 1], [0, -1]), L([1, 0], [-1, 0], true)]);
      put('Collapse to the square base', 'Bring the left and right corner together at the bottom and lay the top corner over them.', { k: 'collapse', dir });
      const p = 'Lift the lowest point of the top layer all the way up. Both sides follow to the middle.'; put('Petal fold', p + ' It helps to crease the lower edges to the middle first.', { k: 'petal' }); put('Turn the paper over', 'Flip it from left to right.', { k: 'turn' }); put('Petal fold again', p, { k: 'petal' }); return out;
    }
    put('Make the creases', `Fold the two slanting lines ${dir === 'valley' ? 'towards you' : 'behind'} and the level line ${dir === 'valley' ? 'behind' : 'towards you'}. Open the paper after each fold.`, { k: 'many', dir, back: true, lines: [L([-1, -1], [1, 1]), L([1, -1], [-1, 1]), L([1, 0], [-1, 0], true)] });
    put(`Collapse to the ${mod.name.toLowerCase()}`, `Bring the left and right side together at the bottom and lay the top ${dir === 'valley' ? 'over' : 'behind'} them. The creases do most of the work.`, { k: 'collapse', dir });
    return out;
  }
  const shut = mod.group === 'Folds' && !back;
  put(shut ? `Fold: ${mod.name.toLowerCase()}` : `Crease: ${mod.name.toLowerCase()}`, mod.text + away + (shut ? '' : ' Open the paper after each fold.'), { k: 'many', dir, ...(shut ? {} : { back: true }), lines: place(f, mod.lines, turn) });
  return out;
}

// A small drawing: the creases on the sheet, or the folded shape
export function icon(mod, shape) {
  if (mod.draw) return `<svg viewBox="-1 -1 2 2" aria-hidden="true">${mod.draw}</svg>`;
  const at = k => { const data = { v: 1, shape: k, steps: [] }; return build({ ...data, open: true, steps: steps(mod, data) }); };
  const strips = ['half', 'letter', 'zigzag'].includes(mod.id);         // drawn with their layers pulled apart
  let s; try { s = at(strips ? 'square' : mod.on || shape); } catch { s = at('square'); }
  const xy = p => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`, F = flat(s).map((f, i) => ({ ...f, up: s.cur[i].up })).sort((a, b) => a.layer - b.layer);
  const open = mod.group === 'Creases', lift = open ? 0 : strips ? .11 : .012, low = Math.min(...F.map(f => f.layer));
  const faces = F.map(f => `<polygon class="${f.up ? 'a' : 'b'}${open ? ' flat' : ''}" points="${f.pts.map(p => xy(V(p.x + (strips ? (f.layer - low) * lift : 0), p.y + (f.layer - low) * lift))).join(' ')}"/>`).join('');
  const lines = open ? s.creases.map(c => `<path d="M${c.a[0]} ${-c.a[1]}L${c.b[0]} ${-c.b[1]}"/>`).join('') : '';
  const b = box(s), top = open ? 0 : (Math.max(...F.map(f => f.layer)) - low) * lift; b.y1 += top; if (strips) b.x1 += top;
  const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, r = Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2 * 1.08;
  return `<svg viewBox="${x - r} ${-y - r} ${2 * r} ${2 * r}" aria-hidden="true">${faces}${lines}</svg>`;
}
