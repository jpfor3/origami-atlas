// The top buttons and the choice of 2, 3 or 4 columns, in every theme and on narrow phones.   node tools/test-library.mjs <folder for pictures> <base url>
import { launch } from './shot.mjs';
const [, , out, url] = process.argv, b = await launch(), errs = []; let bad = 0; const ok = (n, y, m = '') => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', n, m); }; setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 80000).unref();
for (const [w, h] of [[390, 844], [320, 640]]) {
  const g = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); g.setDefaultTimeout(8000); g.on('pageerror', e => errs.push(e.message)); g.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await g.goto(url); await g.waitForSelector('.sheet'); await g.waitForTimeout(500); let tall = {};
  ok(w + ' starts with 2 columns', await g.locator('.cols [aria-pressed=true]').getAttribute('data-n') === '2');
  for (const th of ['night', 'soft', 'play']) {
    await g.tap(`.themes [data-k=${th}]`);
    for (const n of [2, 3, 4]) {
      await g.tap(`.cols [data-n="${n}"]`); await g.waitForTimeout(120);
      const r = await g.evaluate(() => { const q = s => [...document.querySelectorAll(s)], over = q('.doors button,.sheet span,.sheet b,.lib').filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className + ':' + e.textContent.slice(0, 20)), right = q('.lib button:not(.chips *),.lib input').filter(e => e.getBoundingClientRect().right > innerWidth - 4).map(e => e.textContent.slice(0, 20)), y = {}; q('.sheet').forEach(e => { const t = Math.round(e.getBoundingClientRect().top); y[t] = (y[t] || 0) + 1; }); return { over, right, most: Math.max(...Object.values(y)), tall: document.querySelector('.mosaic').offsetHeight, count: q('.sheet').length, make: document.querySelector('.new').getBoundingClientRect().bottom, small: q('.lib .top button:not(.chips *)').filter(e => e.offsetWidth < 38 || e.offsetHeight < 44).length, clash: document.querySelector('.lib h2').getBoundingClientRect().right > document.querySelector('.themes i').getBoundingClientRect().left - 6, level: (() => { const t = {}; q('.sheet').forEach(e => (t[e.offsetTop] ??= new Set()).add(Math.round(e.querySelector('img').getBoundingClientRect().top))); return Object.values(t).every(s => s.size === 1); })() }; });
      ok(`${w} ${th} ${n} columns`, r.most === n && !r.over.length && !r.right.length && r.count === 26 && r.make < 200 && !r.small && !r.clash && r.level, JSON.stringify(r)); tall[n] = r.tall;
      await g.screenshot({ path: `${out}/l-${w}-${th}-${n}.png` });
    }
    ok(`${w} ${th} more columns are shorter`, tall[2] > tall[3] && tall[3] > tall[4]);
  }
  await g.fill('input[type=search]', 'cat'); ok(w + ' one hit stays small', await g.evaluate(() => document.querySelector('.sheet').offsetWidth < innerWidth / 3)); await g.fill('input[type=search]', '');
  await g.reload(); await g.waitForSelector('.sheet'); ok(w + ' kept after reload', await g.locator('.mosaic[data-cols="4"]').count() === 1);
  const chip = n => g.locator('.chips button', { hasText: n }).tap(), names = () => g.locator('.sheet b').allTextContents();
  await chip('Favourites'); ok(w + ' no favourites yet', /tap the heart/.test(await g.textContent('.none'))); await chip('Expert'); ok(w + ' expert', (await names()).includes('Winged dragon'), (await names()).join());
  await g.tap('.sheet:has-text("Winged dragon")'); await g.tap('.heart'); ok(w + ' heart is on', await g.getAttribute('.heart', 'aria-pressed') === 'true'); await g.waitForTimeout(400); await g.screenshot({ path: `${out}/l-${w}-heart.png` });
  await g.reload(); await g.waitForSelector('.sheet'); await chip('Favourites'); ok(w + ' favourite kept', (await names()).join() === 'Winged dragon'); await g.screenshot({ path: `${out}/l-${w}-fav.png` }); ok(w + ' no marks on the tiles', await g.locator('.sheet i, .sheet svg').count() === 0);
  await g.tap('.sheet'); await g.tap('.heart'); await g.tap('.bar .icon'); ok(w + ' favourite removed', await g.locator('.sheet').count() === 0); await chip('All');
  await g.tap('.new'); ok(w + ' make your own opens', await g.locator('.create').count() === 1); await g.tap('.bar .icon'); await g.tap('.lib .link'); ok(w + ' guide opens', await g.locator('.guide').count() === 1);
}
ok('no errors', !errs.length, errs.join()); await b.close(); console.log(bad ? 'NOT GOOD' : 'all good');
