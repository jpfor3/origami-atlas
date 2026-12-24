// Pulling by hand: the held flap moves alone, folds open again, and fold-ins are offered.   node tools/test-pull.mjs <folder> <base url>
import { launch } from './shot.mjs';
const [, , out, url] = process.argv, b = await launch(), errs = []; let bad = 0; setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 85000).unref();
const ok = (n, y, m = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, m); };
const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); await c.addInitScript(() => localStorage.setItem('crease-theme', 'soft'));
const run = async (name, paper, go) => {
  const g = await c.newPage(); g.setDefaultTimeout(9000); g.on('pageerror', e => errs.push(e.stack)); g.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const steps = () => g.evaluate(() => __apps[0].work.data.steps), shot = n => g.screenshot({ path: `${out}/u-${n}.png` }), tabs = async () => (await g.locator('.dir button').allTextContents()).join(', '), keep = async () => { await g.tap('.nav .go'); await g.waitForSelector('.ready'); };
  const pos = p => g.evaluate(([x, y]) => { const s = __apps[0].stage, r = document.querySelector('.art').getBoundingClientRect(), q = s.toScreen(x, y); return [r.left + q[0], r.top + q[1]]; }, p);
  const pull = async (a, t, half) => { const p = await pos(a), q = await pos(t); await g.mouse.move(...p); await g.mouse.down(); await g.mouse.move((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, { steps: 4 }); await g.mouse.move(...q, { steps: 4 }); if (half) await shot(half); const t0 = Date.now(); await g.mouse.up(); await g.waitForSelector('.nav .prev'); const ms = Date.now() - t0; if (ms > 700) ok(name + ': quick answer', false, ms + ' ms'); await g.waitForTimeout(1300); };
  try { await g.goto(url); await g.tap('.new'); await g.tap(`.papers button >> nth=${paper}`); await g.tap('.paper .go'); await g.waitForSelector('.ready'); await go({ g, steps, shot, tabs, keep, pull }); } catch (e) { ok(name, false, e.message.slice(0, 300)); await shot('fail-' + name); }
  await g.close();
};
const w = .72;
await run('flap', 1, async ({ g, steps, shot, tabs, keep, pull }) => {
  await pull([-w, -w], [w / 2, w / 2]); await keep();
  await pull([w / 2, w / 2], [0, 0], 'flap-pull'); const n = await g.evaluate(() => { const s = __apps[0].stage.s, k = s.steps.length - 1, A = s.at(k, 0), B = s.at(k, 1); return B.filter((f, i) => f.pts.some((p, j) => p.distanceTo(A[i].pts[j]) > .1)).length; });
  ok('only the flap tip moves', n === 1, n + ' pieces'); await shot('flap'); await g.tap('.nav .prev');
  await pull([w / 2, w / 2], [-w, -w], 'home-pull'); const t = await tabs(); ok('unfold offered', /Unfold/.test(t), t); await keep(); const last = (await steps()).at(-1); ok('unfold kept', last.op.open === true, last.title + ': ' + last.text); await shot('unfolded');
  await g.tap('.ready'); ok('a base fits again after unfolding', await g.locator('.mods [data-id=square]:enabled').count() === 1);
});
await run('half', 1, async ({ g, steps, shot, tabs, keep, pull }) => {
  await pull([w, w], [w, -w]); await keep(); await pull([w, -w], [.2, -.2]); let t = await tabs(); ok('tuck offered', /Tuck in/.test(t), t); await g.tap('.dir .tuck'); await g.waitForTimeout(500); await shot('tuck-half'); await g.waitForTimeout(900); await shot('tuck'); await keep(); ok('tuck kept', (await steps()).at(-1).op.k === 'tuck', (await steps()).at(-1).text);
  await g.tap('.undo'); await pull([w, 0], [0, 0]); t = await tabs(); ok('fold-in along the fold', /Inside/.test(t) && /Around/.test(t), t); await g.tap('.dir .rev'); await g.waitForTimeout(500); await shot('straight-half'); await g.waitForTimeout(900); await shot('straight'); await keep(); ok('inside kept', (await steps()).at(-1).op.k === 'reverse');
});
await run('envelope', 0, async ({ g, steps, shot, tabs, keep, pull }) => {
  await pull([-1, 0], [.1, 0]); await keep(); await pull([1, 0], [-.1, 0]); await keep(); await pull([0, -1], [0, .1]); await keep(); await pull([0, 1], [0, -.2]); const t = await tabs(); ok('flap goes into the envelope', /Tuck in/.test(t), t); await g.tap('.dir .tuck'); await g.waitForTimeout(1400); await shot('envelope'); await keep(); ok('envelope kept', (await steps()).at(-1).op.k === 'tuck');
});
await run('petal', 1, async ({ g, steps, shot, tabs, keep, pull }) => {
  await g.tap('.ready'); await g.tap('.mods [data-id=square]'); await g.waitForSelector('.nav .go'); await keep(); const y = await g.evaluate(() => { const p = __apps[0].stage.s.cur.flatMap(f => __apps[0].stage.s.pts(f)).map(p => p.y); return [Math.min(...p), Math.max(...p)]; });
  await pull([0, y[0]], [0, y[0] + (y[1] - y[0]) * Math.SQRT2], 'petal-pull'); const t = await tabs(); ok('petal fold by hand', /Petal/.test(t) && await g.getAttribute('.dir .petal', 'aria-pressed') === 'true', t); await shot('petal'); await keep(); ok('petal kept', (await steps()).at(-1).op.k === 'petal');
});
ok('no errors', !errs.length, errs.join('\n').slice(0, 500)); await b.close(); console.log(bad ? 'NOT GOOD' : 'all good');
