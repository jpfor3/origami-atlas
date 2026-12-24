// Every ready-made fold on every paper, in every direction: nothing stretches, tears or gets lost.
import { build, clean, SHAPES, toCode, fromCode } from '../custom.js';
import { MODS, steps, icon } from '../mods.js';
let bad = 0, runs = 0; const ok = (n, y, m = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, m); };
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const check = data => {
  const s = build(clean(data)); let stretch = 0, tear = 0;
  s.steps.forEach((_, i) => { for (const t of [0, .13, .37, .5, .71, .9, 1]) { const at = new Map(); for (const f of s.at(i, t)) f.pts.forEach((p, k) => { const j = (k + 1) % f.pts.length, q = f.poly[k]; stretch = Math.max(stretch, Math.abs(p.distanceTo(f.pts[j]) - Math.hypot(q[0] - f.poly[j][0], q[1] - f.poly[j][1]))); const key = q.map(x => Math.round(x * 1e5)).join(); if (!at.has(key)) at.set(key, p); else tear = Math.max(tear, p.distanceTo(at.get(key))); }); } });
  // at the end every face lies flat in its own layer
  const lie = Math.max(...s.cur.flatMap(f => s.pts(f).map(p => Math.abs(p.z - s.pts(f)[0].z)))), sum = s.cur.reduce((x, f) => x + area(f.poly), 0) / area(s.outline);
  runs++; return { s, stretch, tear, lie, good: stretch < 1e-7 && tear < .06 && lie < 1e-6 && Math.abs(sum - 1) < 1e-6 };
};
const base = (shape, st = []) => ({ v: 1, name: 'x', shape, bg: 0, print: 'plain', steps: st });
for (const m of MODS.filter(m => !m.op)) {          // the ones that need a pocket: check-open.mjs
  const res = [], no = [];
  for (const shape of Object.keys(SHAPES)) for (const dir of ['valley', 'mountain']) for (const back of m.group === 'Folds' ? [false, true] : [m.group === 'Creases']) for (let turn = 0; turn < m.turns; turn++) {
    let st; try { st = steps(m, base(shape), { dir, back, turn }); } catch (e) { no.push(shape); continue; }
    const r = check(base(shape, st)); res.push(r); if (!r.good) console.log('     ', shape, dir, back, turn, r.stretch, r.tear, r.lie);
  }
  ok(m.name, res.length && res.every(r => r.good), `${res.length} ways, largest gap ${Math.max(...res.map(r => r.tear)).toFixed(3)}${no.length ? ', not on ' + [...new Set(no)] : ''}`);
}
// one after the other: 150 random pairs, then a third
let rnd = 11, r = n => Math.floor((rnd = rnd * 16807 % 2147483647) / 2147483647 * n), worst = 0, done = 0, none = 0, fail = 0;
for (let i = 0; i < 150; i++) { const D = base(Object.keys(SHAPES)[i % 3]); for (let k = 0; k < 3; k++) { const m = MODS[r(MODS.length)], o = { turn: r(m.turns), dir: r(2) ? 'valley' : 'mountain', back: m.group === 'Creases' || (m.group === 'Folds' && !!r(2)) }; try { D.steps.push(...steps(m, D, o)); done++; } catch { none++; } }
  if (D.steps.length) { const x = check(D); worst = Math.max(worst, x.tear); if (x.stretch > 1e-7 || x.lie > 1e-6 || x.tear > .3) { fail++; console.log('      ', D.shape, D.steps.map(s => s.title).join(' | '), x.tear); } } }
ok('random combinations', !fail, `${done} added, ${none} refused, largest gap ${worst.toFixed(3)}`);
const shape = (id, on) => { const s = build(base(on, steps(MODS.find(m => m.id === id), base(on)))), p = s.cur.flatMap(f => s.pts(f)), x = p.map(q => q.x), y = p.map(q => q.y); return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)]; };
const [w1, h1] = shape('square', 'diamond'), [w2, h2] = shape('bomb', 'square');
ok('square base is a square on its corner', Math.abs(w1 - 1) < 1e-6 && Math.abs(h1 - 1) < 1e-6, w1.toFixed(3) + ' x ' + h1.toFixed(3)); ok('waterbomb base is half as high as wide', Math.abs(w2 - 1.44) < 1e-6 && Math.abs(h2 - .72) < 1e-6);
const d = clean(base('square', steps(MODS.find(m => m.id === 'grid8'), base('square')))), code = await toCode(d); ok('code round trip', JSON.stringify(await fromCode(code)) === JSON.stringify(d), code.length + ' characters');
let threw = 0; for (const op of [{ k: 'many' }, { k: 'many', lines: [] }, { k: 'many', lines: Array(15).fill({ a: [0, -1], b: [0, 1] }) }, { k: 'many', lines: [{ a: [5, 0], b: [5, 1] }] }, { k: 'many', lines: [{ a: [0, 0], b: [0, 0] }] }, { k: 'many', lines: [null] }]) try { clean(base('square', [{ op }])); } catch { threw++; } ok('refuses broken data', threw === 6, threw);
const t0 = performance.now(); for (const m of MODS) icon(m, 'a4'); ok('drawings', true, `${(performance.now() - t0).toFixed(0)} ms for all`);
console.log(runs, 'models folded.', bad ? 'NOT GOOD' : 'all good');
