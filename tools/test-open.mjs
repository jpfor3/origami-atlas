// Folds the paper boat, the house and the box in a real browser, only with pulls and taps.   node tools/test-open.mjs <folder> <base url>
import { launch } from './shot.mjs';
const [, , out, url] = process.argv, b = await launch(); let bad = 0; setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 75000).unref();
const ok = (n, y, m = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, m); };
async function model(id, paper) {
  const errs = [], g = await (await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })).newPage(); g.setDefaultTimeout(12000); g.on('pageerror', e => errs.push(e.stack)); g.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const shot = n => g.screenshot({ path: `${out}/o-${id}-${n}.png` }), keep = async () => { await g.tap('.nav .go'); await g.waitForSelector('.ready'); }, ready = async m => { await g.tap('.ready'); await g.tap(`.mods [data-id=${m}]`); await g.waitForSelector('.nav .go'); };
  try {
    await g.goto(url); await g.waitForSelector('.new'); await g.tap('.new'); await g.tap(`.papers button >> nth=${paper}`); await g.tap('.paper .go');
    if (id === 'box') { await ready('box'); await g.waitForTimeout(6800); await shot('ready'); await keep(); }
    else {
      const plan = await g.evaluate(async id => { const { MODELS } = await import('./folds.js'), { CLASSICS } = await import('./classics.js'); const c = CLASSICS.find(m => m.id === id); return (c || MODELS.find(m => m.id === id)).source.steps.map(s => s.op); }, id);
      for (const [i, op] of plan.entries()) {
        if (op.k === 'open' || op.k === 'pull') { await ready(op.k); await g.waitForTimeout(500); await shot(i + '-half'); await keep(); continue; }
        const at = await g.evaluate(async op => { const { parts } = await import('./custom.js'), { squashes } = await import('./open.js'), { build } = await import('./custom.js'), s = build({ ...__apps[0].work.data, open: true }), far = p => (op.b[0] - op.a[0]) * (p.y - op.a[1]) - (op.b[1] - op.a[1]) * (p.x - op.a[0]), l = Math.hypot(op.b[0] - op.a[0], op.b[1] - op.a[1]);
          const o = op.k === 'squash' ? squashes(s, op.a, op.b, op.dir)[op.part] : parts(s, op.a, op.b, op.dir)[op.part], p = o.polys.flat().reduce((m, q) => far(q) > far(m) + 1e-6 ? q : m), k = 2 * far(p) / l, n = [-(op.b[1] - op.a[1]) / l, (op.b[0] - op.a[0]) / l], T = [p.x - k * n[0], p.y - k * n[1]];
          const st = __apps[0].stage, r = document.querySelector('.art').getBoundingClientRect(), z = q => { const v = st.toScreen(...q); return [r.left + v[0], r.top + v[1]]; }; return [z([p.x, p.y]), z(T)]; }, op);
        await g.mouse.move(...at[0]); await g.mouse.down(); await g.mouse.move((at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2, { steps: 3 }); await g.mouse.move(...at[1], { steps: 3 }); await g.mouse.up(); await g.waitForSelector('.nav .prev');
        if (op.k === 'squash') { ok(`${id} ${i + 1}: squash offered`, await g.locator('.flat2').count() === 1); await g.tap('.flat2'); await g.waitForTimeout(400); await shot(i + '-half'); } else if (op.dir === 'mountain') await g.tap('.dir button >> nth=1');
        for (let n = 0; n < 12; n++) { const now = await g.locator('.part').count() ? +(await g.textContent('.part')).match(/\d+/)[0] - 1 : 0; if (now === op.part) break; await g.tap('.part'); }
        if (op.both && await g.getAttribute('.both', 'aria-pressed') !== 'true') await g.tap('.both'); await g.waitForTimeout(100); await keep();
      }
    }
    const same = await g.evaluate(async id => { const { CLASSICS } = await import('./classics.js'), { build } = await import('./custom.js'), size = d => { const s = build(d), p = s.cur.flatMap(f => s.pts(f, f.M)); return [s.cur.length, ...['x', 'y', 'z'].map(k => +(Math.max(...p.map(q => q[k])) - Math.min(...p.map(q => q[k]))).toFixed(2))].join(); }; return [size(__apps[0].work.data), size(CLASSICS.find(m => m.id === id).source)]; }, id);
    ok(id + ' came out like the one in the library', same[0] === same[1], same.join(' | '));
    await g.tap('.panel .go'); await g.fill('#name', 'My ' + id); await g.waitForTimeout(300); await shot('finish'); await g.tap('.panel .go'); await g.waitForSelector('.share'); ok(id + ' saved', true); await g.tap('.again'); await g.waitForTimeout(500); await shot('model');
  } catch (e) { ok(id, false, e.message.slice(0, 300)); await shot('fail'); }
  ok(id + ': no errors', !errs.length, errs.join('\n').slice(0, 400));
}
await Promise.all([model('boat', 2), model('house', 1), model('box', 0)]); await b.close(); console.log(bad ? 'NOT GOOD' : 'all good');
