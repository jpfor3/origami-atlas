// Builds models by hand in a real browser, on a private server with its own data.   node tools/test-editor.mjs <folder> <base url>
import { launch } from './shot.mjs';
const [, , out, url] = process.argv, b = await launch(), bad = []; let fails = 0;
const ok = (n, y, m = '') => { if (!y) fails++; console.log(y ? 'ok  ' : 'FAIL', n, m); };
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 100000).unref();
const c = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }), g = await c.newPage(); g.setDefaultTimeout(5000);
g.on('pageerror', e => bad.push(e.stack)); g.on('console', m => m.type() === 'error' && bad.push(m.text()));
const shot = async n => { await g.waitForTimeout(350); await g.screenshot({ path: `${out}/e-${n}.png` }); };
const pos = (x, y) => g.evaluate(([x, y]) => { const s = __apps[0].stage, r = document.querySelector('.art').getBoundingClientRect(), p = s.toScreen(x, y); return [r.left + p[0], r.top + p[1]]; }, [x, y]);
const pull = async (a, t, hold) => { const p = await pos(...a), q = await pos(...t); await g.mouse.move(...p); await g.mouse.down(); await g.mouse.move((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, { steps: 4 }); await g.mouse.move(q[0] + 4, q[1] - 3, { steps: 4 }); if (hold) await shot(hold); await g.mouse.up(); await g.waitForTimeout(120); };
const keep = async () => { await g.click('.nav .go'); await g.waitForTimeout(150); }, data = () => g.evaluate(() => __apps[0].work.data);
await g.goto(url); await g.waitForSelector('.new'); await g.click('.new'); await shot('create'); await g.click('.papers button >> nth=0'); await shot('paper'); await g.click('.looks button >> nth=4'); await g.click('.prints button >> nth=1'); await g.click('.paper .go'); await shot('empty');
await pull([0, -1], [0, 1], 'pull'); await shot('choose'); await keep(); ok('first fold', (await data()).steps.length === 1);
await pull([-1, 0], [.36, .64]); ok('both sides offered', await g.locator('.both:enabled').count() === 1); await g.click('.both'); await shot('both'); await keep(); let d = await data(); ok('both sides kept', d.steps[1].op.both === true, d.steps[1].text);
await pull([0, 1], [0, .2]); ok('part choice', /Part 1 of \d/.test(await g.textContent('.part'))); await g.click('.part'); await keep();
await pull([0, 1], [0, .2]); await g.click('.dir button >> nth=1'); await shot('behind'); await keep(); d = await data(); ok('behind kept', d.steps[3].op.dir === 'mountain');
await g.click('.repaper'); await g.click('.looks button >> nth=2'); await g.click('.looks button >> nth=4'); await g.click('.paper .go'); ok('paper can change between folds', (await data()).steps.length === 4); await g.click('.undo'); ok('undo', (await data()).steps.length === 3); await g.click('.turn'); { const t0 = Date.now(); await g.waitForFunction(() => __apps[0].work.data.steps.length === 4, null, { timeout: 5000 }).catch(() => {}); console.log('     turning took', Date.now() - t0, 'ms'); } ok('turned over', (await data()).steps.length === 4);
await g.reload(); await g.waitForSelector('.new'); await g.click('.new'); await g.click('.cont'); ok('draft after reload', (await data()).steps.length === 4);
await g.click('.panel .go'); await g.click('.panel .go'); ok('asks for a name', /name/.test(await g.textContent('.err')));
await g.fill('#name', 'Cup <b>& "Co"'); ok('paper chosen at the start is kept', await g.evaluate(() => { const d = __apps[0].work.data; return d.bg === 4 && d.print === 'dots'; }) && !await g.locator('.looks').count()); ok('no tipping for flat models', !await g.locator('.tip').isVisible()); await g.click('.roll'); await g.click('.roll'); await shot('finish'); await g.click('.panel .go'); await g.waitForSelector('.share'); await shot('saved');
ok('saved in the library', /in the library/.test(await g.textContent('.say')));
await g.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); }); await g.click('.share'); await g.waitForSelector('.sheetup'); const code = await g.inputValue('.sheetup textarea'); ok('code shown', code.startsWith('CREASE1.'), code.length + ' characters'); await g.click('.sheetup .go');
// a friend on another device, whose browser has no library
const f = await (await b.newContext({ viewport: { width: 360, height: 640 } })).newPage(); f.on('pageerror', e => bad.push(e.stack));
await f.route('**/api/**', r => r.abort()); await f.goto(url); await f.waitForSelector('.new'); await f.waitForTimeout(300); ok('friend starts without it', await f.locator('.sheet').count() === 24);
await f.click('.new'); await f.fill('#code', 'CREASE1.nonsense'); await f.click('.open'); await f.waitForFunction(() => document.querySelector('.err').textContent); ok('bad code explained', true, await f.textContent('.err'));
await f.fill('#code', 'look at this: ' + code); await f.click('.open'); await f.waitForSelector('#name'); ok('code opens', await f.inputValue('#name') === 'Cup <b>& "Co"'); await f.click('.panel .go'); await f.waitForSelector('.share'); ok('kept on the device', /on this device/.test(await f.textContent('.say')));
await f.reload(); await f.waitForSelector('.sheet'); ok('still there after reload', await f.locator('.sheet').count() === 25); await f.screenshot({ path: out + '/e-friend.png' });
// second device sees the shared library; steps, edit, delete
const h = await (await b.newContext({ viewport: { width: 360, height: 640 } })).newPage(); await h.goto(url); await h.waitForFunction(() => document.querySelectorAll('.sheet').length === 25, null, { timeout: 5000 }).then(() => ok('second device sees it', true), () => ok('second device sees it', false));
ok('no markup from names', await h.locator('.sheet b b').count() === 0);
await g.click('.again'); await shot('model'); await g.click('.foot .go'); for (let i = 0; i < 4; i++) await g.click('.nav .go'); ok('folds step by step', /is folded/.test(await g.textContent('.done h2'))); await g.click('.done .go');
await g.click('.sheet >> nth=0'); await g.click('.edit'); ok('editing starts with the paper', await g.locator('.paper .looks').count() === 1); await g.click('.paper .go'); ok('edit opens', (await data()).steps.length === 4); await g.click('.bar .icon');
await g.click('.sheet >> nth=0'); await g.click('.del'); ok('asks before deleting', /Really/.test(await g.textContent('.del'))); await g.click('.del'); await g.waitForFunction(() => document.querySelectorAll('.sheet').length === 24, null, { timeout: 4000 }); ok('deleted', true);
// a model that stands: a dart
await g.click('.new'); await g.click('.papers button >> nth=2'); await g.click('.paper .go'); await pull([.62, .877], [0, .257]); await g.click('.both'); await keep();
await pull([.62, 0 - .877], [-.62, -.877]); await g.click('.dir button >> nth=1'); await g.locator('.slide input').fill('160'); await g.locator('.slide input').dispatchEvent('change'); await shot('stand'); await keep(); d = await data(); ok('stands up', d.steps[1].op.deg === 160 && d.steps[1].op.both, JSON.stringify(d.steps[1].op));
await pull([.62, -.877], [-.42, -.877]); await shot('wing'); if (await g.locator('.both:enabled').count()) await g.click('.both'); await keep(); ok('wings', (await data()).steps[2].op.both === true); await g.click('.panel .go'); await shot('dart');
await b.close(); console.log('errors:', bad); console.log(fails || bad.length ? 'NOT GOOD' : 'all good');
