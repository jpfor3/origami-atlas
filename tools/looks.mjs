// Pictures of all three themes.   node tools/looks.mjs <folder>
import { serve, launch } from './shot.mjs';
const [, , out] = process.argv, s = await serve(), b = await launch(), url = `http://127.0.0.1:${s.address().port}/index.html`, bad = [];
await Promise.all(['night', 'soft', 'play'].map(async th => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await c.addInitScript(t => localStorage.setItem('crease-theme', t), th);
  const g = await c.newPage(); g.on('pageerror', e => bad.push(e.message)); g.on('console', m => m.type() === 'error' && bad.push(m.text()));
  const shot = n => g.screenshot({ path: `${out}/th-${th}-${n}.png` });
  await g.goto(url); await g.waitForSelector('.sheet'); await g.waitForTimeout(1500); await shot('1');
  await g.tap('.sheet:has-text("dragon")'); await g.waitForTimeout(3300); await shot('2'); await g.tap('.model .go'); await g.waitForTimeout(2300); await shot('3'); await g.tap('.bar .icon');
  await g.goto(url); await g.tap('.sheet:has-text("Elephant")'); await g.waitForTimeout(3300); await shot('4');
  await g.goto(url); await g.tap('.new'); await g.tap('.papers button >> nth=0'); await g.tap('.paper .go'); await g.waitForTimeout(500); await shot('5');
}));
console.log('errors:', bad); await b.close(); s.close();
