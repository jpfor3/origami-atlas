// node tools/test.mjs <images|flow|views> <folder for test pictures>   The three parts can run at the same time.
import { serve, launch } from './shot.mjs';
const [, , part, out] = process.argv, s = await serve(), b = await launch(), url = `http://127.0.0.1:${s.address().port}/index.html`, bad = [];
const page = async (w, h, k, q = '', wait = 3800) => { const g = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: k, hasTouch: true }); g.on('pageerror', e => bad.push(e.message)); g.on('console', m => m.type() === 'error' && bad.push(m.text())); await g.goto(url + q); await g.waitForSelector('.view'); await g.waitForTimeout(wait); return g; };
const shots = n => g => g.waitForTimeout(700).then(() => g.screenshot({ path: `${out}/t-${n}.png` }));
const ok = (name, yes) => console.log(yes ? 'ok  ' : 'FAIL', name);
if (part === 'images') {
  const names = ['1-library', '2-model', '3-fold-step', '4-fold-guide'];
  for (let i = 0; i < 4; i++) { const g = await page(390, 844, 2, '?screen=' + i); await g.screenshot({ path: `concepts/${names[i]}.png` }); await g.close(); }
  const g = await page(1736, 1080, 1.5, '', 7000); await g.screenshot({ path: 'concepts/0-overview.png' });
}
if (part === 'flow') {
  const g = await page(360, 640, 1);
  await shots('lib')(g);
  await g.click('.chips button:has-text("Hard")'); ok('filter', await g.locator('.sheet').count() === 3);
  await g.click('.chips button:has-text("All")'); await g.fill('input[type=search]', 'zzz'); ok('empty search', await g.locator('.none').count() === 1);
  await g.fill('input[type=search]', 'cat'); await g.click('.sheet'); await g.click('.tabs button:nth-child(2)'); await shots('plan')(g);
  await g.click('.go'); await shots('step')(g);
  await g.click('.goal'); ok('goal opens model', await g.locator('.model').count() === 1); await g.click('.bar .icon'); ok('back to step 1', (await g.textContent('.panel h2')).includes('Step 1 of 4'));
  for (let i = 0; i < 3; i++) { await g.click('.nav .go'); const o = await g.evaluate(() => [document.querySelector('.art').clientHeight, document.documentElement.scrollWidth, document.querySelector('.panel').getBoundingClientRect().bottom]); ok('layout step ' + (i + 2), o[0] > 180 && o[1] <= 360 && o[2] <= 641); }
  await g.click('.nav .prev'); await g.click('.kind'); await shots('guide')(g); await g.click('.bar .icon'); ok('back from guide', (await g.textContent('.panel h2')).includes('Step 3'));
  await g.click('.nav .go'); await g.click('.nav .go'); await g.waitForTimeout(3600); await shots('done')(g); ok('finish', (await g.textContent('.done h2')).includes('cat'));
  await g.click('.done .go'); await g.fill('input[type=search]', ''); ok('no marks', await g.locator('.sheet i').count() === 0);
  await g.reload(); await g.waitForSelector('.sheet'); ok('no count of folded models', !/folded \d/.test(await g.textContent('.lib')));
}
if (part === 'views') {
  const g = await page(390, 844, 1, '?screen=1', 4500), gapOk = await g.evaluate(() => document.querySelector('.hint').getBoundingClientRect().bottom <= document.querySelector('.sides button').getBoundingClientRect().top); ok('hint clear of buttons', gapOk);
  const st = () => g.evaluate(() => { const s = __apps[0].stage; return { yaw: s.yaw, pitch: s.pitch, zoom: s.zoom, base: s.view }; });
  const box = await g.locator('canvas').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, a = await st();
  await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x + 100, y + 20, { steps: 5 }); await g.mouse.up(); const c = await st(); ok('drag turns', Math.abs(c.yaw - a.yaw) > 40);
  await g.waitForTimeout(400); ok('glide', Math.abs((await st()).yaw - c.yaw) > 1);
  for (let i = 0; i < 6; i++) { await g.mouse.move(x, y - 150); await g.mouse.down(); await g.mouse.move(x, y + 150, { steps: 3 }); await g.mouse.up(); } let e = await st(); ok('reaches the top', e.base.pitch + e.pitch > 80);
  for (let i = 0; i < 9; i++) { await g.mouse.move(x, y + 150); await g.mouse.down(); await g.mouse.move(x, y - 150, { steps: 3 }); await g.mouse.up(); } e = await st(); ok('reaches the underside', e.base.pitch + e.pitch < -80);
  await g.mouse.wheel(0, -300); await g.waitForTimeout(100); ok('wheel zoom', (await st()).zoom > 1.2);
  const z = (await st()).zoom, cdp = await g.context().newCDPSession(g), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] });
  await touch('touchStart', 80); await touch('touchMove', 60); await touch('touchMove', 50); await touch('touchEnd'); ok('pinch zoom', (await st()).zoom < z);
  for (const n of ['Front', 'Side', 'Back', 'Top', 'Below']) { await g.click(`.sides button:has-text("${n}")`); await g.waitForTimeout(1100); await g.screenshot({ path: `${out}/t-v${n}.png` }); }
}
await b.close(); s.close(); console.log(part, 'errors:', bad);
