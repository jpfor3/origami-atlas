// Do the folds really play? With normal motion, with "Reduce motion", and on a slow phone.   node tools/test-play.mjs <base url>
import { launch } from './shot.mjs';
const b = await launch(), url = process.argv[2]; let bad = 0; setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 80000).unref();
await Promise.all([['normal', 'no-preference', 1], ['reduce motion', 'reduce', 1], ['slow phone', 'no-preference', 6]].map(async ([name, reducedMotion, slow]) => {
  const g = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion })).newPage();
  if (slow > 1) await (await g.context().newCDPSession(g)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  await g.goto(url); await g.click('.sheet:has-text("Cat")'); await g.waitForSelector('.model .go');
  const watch = () => g.evaluate(() => new Promise(done => { const seen = new Set(), t0 = performance.now(); let first = 0, end = 0; const tick = () => { const r = document.querySelector('.step .panel input'), v = r ? +r.value : 0, now = performance.now() - t0; if (v > 0 && !first) first = now; if (v > 0 && v < 1) seen.add(v.toFixed(3)); if (v >= 1 && !end) end = now; if (end || now > 14000) done({ frames: seen.size, ms: Math.round(end - first) }); else requestAnimationFrame(tick); }; tick(); }));
  await g.click('.model .go'); const auto = await watch(); await g.click('.slide .icon'); await g.waitForTimeout(60); const again = await watch(); await g.click('.nav .go'); const next = await watch();
  const ok = [auto, again, next].every(x => x.frames >= 8 && x.ms >= 1000); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify({ auto, again, next }));
}));
await b.close(); console.log(bad ? 'NOT GOOD' : 'all good');
