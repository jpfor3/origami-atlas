// The editor: pull a corner to where it should land, choose how it folds, name the model.
import { SHAPES, LOOKS, PRINTS, dressOf, build, box, flat, parts, snaps, line, clean, toCode, fromCode, lone } from './custom.js';
import { points } from './reverse.js';
import { squashes } from './open.js';
import { MODS, steps, icon } from './mods.js';
import { readPicture } from './pictures.js';
import { saveModel, dropModel, draft, newId } from './store.js';
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const BACK = svg('M15 4 7 12l8 8'), CLOSE = svg('M5 5l14 14M19 5 5 19'), UNDO = svg('M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9');
const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
const fresh = shape => ({ v: 1, name: '', shape, bg: 0, print: 'plain', steps: [] });
const BAR = 58;                             // the title bar covers this much of the drawing
const TOP = { rx: -90, yaw: 0, pitch: 88 };
const look = data => ({ ...dressOf(data), id: 'draft' });

// Words for a place on the paper, for the automatic text
function where([x, y], b, corner) {
  const h = (x - b.x0) / (b.x1 - b.x0 || 1), v = (y - b.y0) / (b.y1 - b.y0 || 1), a = v > .7 ? 'top' : v < .3 ? 'bottom' : '', c = h > .7 ? 'right' : h < .3 ? 'left' : '';
  const w = [a, c].filter(Boolean).join(' '); return corner ? `${w || 'middle'} corner` : w ? `${w} side` : 'middle';
}
function words(op, g, t, s) {
  if (op.k === 'turn') return { title: 'Turn the paper over', text: 'Flip it from left to right.' };
  if (op.k === 'rotate') return { title: 'Turn the paper', text: `Turn it ${Math.abs(op.deg)}° to the ${op.deg > 0 ? 'left' : 'right'}.` };
  if (op.k === 'reverse') return op.inside ? { title: 'Push the point inside', text: 'Open the point a little, push it in between its own layers along the crease, and close it again. This is a reverse fold.' } : { title: 'Wrap the point around', text: 'Open the point a little, turn it over around its own layers along the crease, and close it again. This is an outside reverse fold.' };
  if (op.k === 'squash') return { title: 'Squash fold', text: 'Lift the flap until it stands up, open it between its two layers and press it flat, so that its edge lands on the crease below.' };
  const b = box(s), from = where(g, b, true), dx = t[0] - g[0], dy = t[1] - g[1], way = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'up' : 'down') : dx > 0 ? 'to the right' : 'to the left', behind = op.dir === 'mountain' ? ' behind' : '';
  const title = op.back ? 'Make a crease' : `Fold ${op.both ? 'both sides' : `the ${from}`}${behind} ${behind ? '' : way}`.trim();
  let text = `Fold the ${from}${behind ? ' behind the paper,' : ''} to the ${where(t, b)}.`;
  if (op.deg < 180 && !op.back) text = `Fold the ${from} ${behind ? 'away from you' : 'towards you'} and let it stand at about ${op.deg}°.`;
  return { title, text: text + (op.both ? ' Do the same on the other side.' : '') + (op.back ? ' Press the fold and open it again.' : '') };
}

export const makerScreens = {
  // Start: choose paper, go on with a draft, or paste a friend's code
  create() {
    const d = draft.get();
    const v = el(`<section class="view create"><div class="bar"><button class="icon" aria-label="Back">${BACK}</button><b>New model</b></div>
      <div class="body">${this.helper('Which paper do you start with?')}<div class="papers">${Object.entries(SHAPES).map(([k, [n]]) => `<button data-k="${k}"><svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><polygon points="${SHAPES[k][1].map(p => `${p[0]},${-p[1]}`).join(' ')}"/></svg>${n}</button>`).join('')}</div>
      ${d ? '<button class="go cont">Go on with your last model</button>' : ''}
      <h2>Got a model from a friend?</h2><p>Paste the code here. You can look at the model before you keep it.</p>
      <textarea id="code" rows="3" aria-label="Code from a friend" placeholder="CREASE1." autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="err" role="alert"></p><button class="link open">Open the code</button></div></section>`);
    v.querySelector('.icon').onclick = () => this.back();
    v.querySelectorAll('.papers button').forEach(b => b.onclick = () => { this.work = { id: newId(), data: fresh(b.dataset.k) }; this.go('paper'); });
    if (d) v.querySelector('.cont').onclick = () => { this.work = d; this.go('make'); };
    v.querySelector('.open').onclick = async () => {
      const err = v.querySelector('.err'); err.textContent = '';
      try { const data = await fromCode(v.querySelector('textarea').value); this.work = { id: newId(), data, gift: true }; if (v.isConnected) this.go('finish'); } catch (e) { err.textContent = e.message; }
    };
    this.mount(v);
  },

  // First the paper: colours and pattern. From the folds or the last screen (visit) it leads back there.
  paper(visit) {
    const W = this.work, data = W.data, n = data.steps.length;
    // Before the first fold: the sheet from its coloured side, with one corner turned over to show the other side
    const g = SHAPES[data.shape][1].reduce((a, p) => p[0] * .6 + p[1] > a[0] * .6 + a[1] ? p : a), sample = n ? data : { ...data, stand: undefined, steps: [{ op: { k: 'turn' } }, { op: { k: 'fold', ...line(g, g.map(x => x * .2)), dir: 'valley' } }] }, sheet = build(sample);
    const v = el(`<section class="view finish paper"><div class="scroll"><div class="art"></div><div class="panel">
      <div class="field"><span>Paper: <span class="which"></span></span><div class="looks" role="group" aria-label="Paper">${LOOKS.map((l, i) => `<button aria-label="${l.label}" title="${l.label}" style="background:${l.shine ? `linear-gradient(125deg,${l.paper} 25%,#fff8 48%,${l.paper} 70%)` : 'none'} ${l.paper}"></button>`).join('')}</div>
        <div class="mix"><label><input type="color" class="c1">Main colour</label><label><input type="color" class="c2">Other side</label><button class="link metal">Metallic</button></div></div>
      <div class="field">Pattern<div class="tabs prints">${['None', 'Dots', 'Waves', 'Stars', 'Picture'].map(x => `<button>${x}</button>`).join('')}</div>
        <input type="file" class="file" accept="image/*" hidden aria-label="Picture for the paper"><p class="err pic" role="alert"></p>
        <div class="image" hidden><div class="tabs style"><button>Photo</button><button>Two colours</button></div>
          <label class="slide">Repeat<input type="range" min="1" max="8" step="1"><span class="deg"></span></label>
          <div class="row3"><button class="link turnp">Turn</button><button class="link mirror">Mirrored</button><button class="link swap">Replace</button></div></div></div>
      <button class="go">${visit ? 'Done' : n ? 'Go on to the folds' : 'Start folding'}</button></div></div>
      <div class="bar"><button class="icon" aria-label="Back">${BACK}</button><b>Your paper</b></div></section>`);
    const $ = q => v.querySelector(q), looks = [...v.querySelectorAll('.looks button')], prints = [...v.querySelectorAll('.prints button')];
    const refresh = () => {
      const L = LOOKS[data.bg], D = dressOf(data), im = data.print === 'image' && data.image, mine = data.paper || data.back || data.shine !== undefined; $('.which').textContent = mine ? 'My own colours' : L.label; v.style.setProperty('--bg', L.bg); v.style.setProperty('--on', L.ink);
      looks.forEach((b, i) => b.setAttribute('aria-pressed', !mine && i === data.bg)); prints.forEach((b, i) => b.setAttribute('aria-pressed', PRINTS[i] === data.print));
      $('.c1').value = D.paper; $('.c2').value = D.back; $('.metal').setAttribute('aria-pressed', !!D.shine);
      $('.image').hidden = !im; if (im) { const r = $('.image input'), [a, b] = v.querySelectorAll('.style button'); r.value = im.n; fill(r); $('.image .deg').textContent = im.n + ' ×'; a.setAttribute('aria-pressed', !im.two); b.setAttribute('aria-pressed', !!im.two); $('.mirror').setAttribute('aria-pressed', !!im.mirror); }
      const { yaw, pitch, zoom } = this.stage; this.stage.model(look(data), sheet); Object.assign(this.stage, { yaw, pitch, zoom }); this.fit();
    };
    looks.forEach((b, i) => b.onclick = () => { data.bg = i; delete data.paper; delete data.back; delete data.shine; tint(); });
    const file = $('.file'), tint = () => { if (!W.gift && n) draft.set({ id: W.id, data }); refresh(); }, pic = f => () => { f(data.image); tint(); };
    prints.forEach((b, i) => b.onclick = () => { $('.pic').textContent = ''; if (PRINTS[i] === 'image' && !data.image) return file.click(); data.print = PRINTS[i]; tint(); });
    $('.c1').oninput = e => { data.paper = e.target.value; tint(); }; $('.c2').oninput = e => { data.back = e.target.value; tint(); }; $('.metal').onclick = () => { data.shine = !dressOf(data).shine; tint(); };
    file.onchange = async () => {
      const f = file.files[0], err = $('.pic'); file.value = ''; if (!f) return; err.textContent = '';
      try { const src = await readPicture(f); data.image = { n: 1, ...data.image, src }; data.print = 'image'; tint(); } catch (e) { err.textContent = e.message; }
    };
    $('.swap').onclick = () => file.click(); $('.turnp').onclick = pic(m => { m.turn = ((m.turn || 0) + 1) % 4; }); $('.mirror').onclick = pic(m => { m.mirror = !m.mirror; }); $('.image input').oninput = e => pic(m => { m.n = +e.target.value; })();
    v.querySelectorAll('.style button').forEach((b, i) => b.onclick = pic(m => { m.two = !!i; }));
    $('.bar .icon').onclick = () => this.back(); $('.go').onclick = () => visit ? this.back() : this.go('make');
    this.stage.yaw = this.stage.pitch = 0; this.stage.zoom = 1; this.canvas.setAttribute('aria-label', 'Your paper. Drag to turn it.');
    this.mount(v, $('.art')); this.paint = () => this.stage.draw(99, { fit: .84, lift: -.05 }); refresh(); this.fit();
  },

  make() {
    const W = this.work, data = W.data, stage = this.stage; let s = build({ ...data, open: true }), pull = null, op = null, tag = null, list = [], t = 1, preview = null;
    const v = el(`<section class="view make"><div class="bar"><button class="icon" aria-label="Close the editor">${CLOSE}</button><b></b><button class="link end repaper">Paper</button><button class="icon undo" aria-label="Undo the last fold">${UNDO}</button></div>
      <div class="art"><svg class="over" aria-hidden="true"></svg></div><div class="panel"></div></section>`);
    const over = v.querySelector('.over'), panel = v.querySelector('.panel'), art = v.querySelector('.art');
    const dress = () => { v.style.setProperty('--bg', LOOKS[data.bg].bg); v.style.setProperty('--on', LOOKS[data.bg].ink); };
    dress(); stage.model(look(data), s); stage.yaw = stage.pitch = 0; stage.zoom = 1; stage.locked = true;
    const store = () => draft.set(data.steps.length ? { id: W.id, data } : null);
    const P = p => stage.toScreen(p[0], p[1]).map(x => x.toFixed(1)).join(' ');
    const poly = q => `M${q.map(p => P([p.x, p.y])).join('L')}Z`;
    const again = v.querySelector('.repaper'); again.onclick = () => this.go('paper', true);
    this.paint = () => {
      again.style.visibility = preview ? 'hidden' : '';
      if (preview) { stage.s = preview; stage.draw(Math.min(data.steps.length + t, preview.steps.length - .00001), { marks: true, fit: .92 }); over.replaceChildren(); return; }
      stage.draw(0, { still: { faces: flat(s), view: TOP }, fit: zoomed(), lift: -BAR / 2 / stage.h }); dots();
    };
    // Paper as large as the free space allows, with room to pull beyond its edge
    const zoomed = () => { const b = box(s), w = b.x1 - b.x0, h = (b.y1 - b.y0) * stage.h / (stage.h - BAR), a = stage.w / stage.h; return .84 * Math.max(1, Math.hypot(w, b.y1 - b.y0)) / (a < 1 ? Math.max(w, h * a) : Math.max(h, w / a)); };
    const corners = () => { const c = []; flat(s).forEach(f => f.pts.forEach(p => { if (!c.some(q => Math.hypot(q[0] - p.x, q[1] - p.y) < .01)) c.push([p.x, p.y]); })); return c; };
    let grips = corners();
    const dots = () => {
      over.setAttribute('viewBox', `0 0 ${stage.w} ${stage.h}`);
      if (!pull) { over.innerHTML = grips.map(p => { const [x, y] = P(p).split(' '); return `<circle cx="${x}" cy="${y}" r="${grips.length > 24 ? 2.5 : 7}"/>`; }).join(''); return; }
      let out = pull.snaps.filter(o => o.kind === 'point' || (o.kind === 'edge' && o.near)).map(o => { const [x, y] = P(o.t).split(' '); return `<circle class="aim${o === pull.hit ? ' hit' : ''}" cx="${x}" cy="${y}" r="${o === pull.hit ? 13 : 5}"/>`; }).join('');
      if (pull.line) {
        const { a, b } = pull.line, d = [b[0] - a[0], b[1] - a[1]], k = 4 / Math.hypot(...d);
        const mir = p => { const l = Math.hypot(...d), x = d[0] / l, y = d[1] / l, n = (p.x - a[0]) * y - (p.y - a[1]) * x; return { x: p.x - 2 * n * y, y: p.y + 2 * n * x }; };
        if (pull.part) out = `<path class="gone2" d="${pull.part.polys.map(poly).join('')}"/><path class="ghost" d="${pull.part.polys.map(q => poly(q.map(mir))).join('')}"/>` + out;
        out += `<path class="crease" d="M${P([a[0] - d[0] * k, a[1] - d[1] * k])}L${P([b[0] + d[0] * k, b[1] + d[1] * k])}"/>`;
      }
      const [x, y] = pull.at; over.innerHTML = out + `<circle class="hand" cx="${x}" cy="${y}" r="11"/>`;
    };
    const near = e => { const r = art.getBoundingClientRect(); return [(e.clientX - r.left) * stage.w / r.width, (e.clientY - r.top) * stage.h / r.height]; };
    const dist = (p, q) => { const [x, y] = stage.toScreen(p[0], p[1]); return Math.hypot(x - q[0], y - q[1]); };
    // Without a better target, a corner slides along the nearest edge or crease
    const onEdge = at => {
      const p = stage.toPaper(...at); let best = null, bd = 13;
      for (const f of flat(s)) f.pts.forEach((a, i) => { const b = f.pts[(i + 1) % f.pts.length], x = b.x - a.x, y = b.y - a.y, k = ((p[0] - a.x) * x + (p[1] - a.y) * y) / (x * x + y * y || 1); if (k < 0 || k > 1) return; const q = [a.x + x * k, a.y + y * k], d = dist(q, at); if (d < bd) { bd = d; best = q; } });
      return best;
    };
    art.style.touchAction = 'none';
    art.onpointerdown = e => {
      if (preview) return;                                        // in the preview a drag turns the paper instead
      e.preventDefault(); e.stopPropagation(); const at = near(e); let g = grips.slice().sort((x, y) => dist(x, at) - dist(y, at))[0];
      if (dist(g, at) > 34) { const p = stage.toPaper(...at), inside = flat(s).some(f => { let c = 0; f.pts.forEach((a, i) => { const b = f.pts[(i + 1) % f.pts.length], k = (b.x - a.x) * (p[1] - a.y) - (b.y - a.y) * (p[0] - a.x); c += Math.sign(k); }); return Math.abs(c) === f.pts.length; }); if (!inside) return; g = p; }
      pull = { g, at, snaps: snaps(s, g) }; try { art.setPointerCapture(e.pointerId); } catch {} dots();
    };
    art.onpointermove = e => {
      if (!pull) return; const at = near(e); pull.at = at;
      let best = null, bd = 18; for (const o of pull.snaps) { const d = dist(o.t, at) + (o.kind === 'point' ? 0 : o.kind === 'edge' ? 2 : 7); o.near = d < 80; if (d < bd) { bd = d; best = o; } }
      pull.hit = best; const to = best ? best.t : onEdge(at) || stage.toPaper(...at);
      if (Math.hypot(to[0] - pull.g[0], to[1] - pull.g[1]) < .05) pull.line = pull.part = null;
      else { pull.to = to; pull.line = best ? { a: best.a, b: best.b } : line(pull.g, to); const key = pull.line.a.join() + pull.line.b.join(); if (key !== pull.key) { pull.key = key; pull.part = parts(s, pull.line.a, pull.line.b, 'valley')[0]; } }
      if (pull.line) pull.at = stage.toScreen(...to); dots();
    };
    art.onpointerup = art.onpointercancel = e => {
      if (!pull) return; const p = pull; pull = null;
      if (e.type === 'pointercancel' || !p.line) return dots();
      op = { k: 'fold', ...p.line, dir: 'valley', part: 0, deg: s.standing ? 90 : 180 }; tag = { g: p.g, to: p.to };
      turns = points(s, op.a, op.b); way = 'valley'; flats = squashes(s, op.a, op.b, way); if (!flats.length) { way = 'mountain'; flats = squashes(s, op.a, op.b, way); } choices(); if (!list.length) { op.dir = 'mountain'; choices(); }
      if (!list.length && flats.length) toReverse('squash'); else if (!list.length && turns.length) toReverse('reverse');
      if (!list.length) { op = null; idle('That fold would tear the paper. Try another place.'); return dots(); }
      detail();
    };
    let turns = [], flats = [], way = 'valley';                      // points that can be reversed, and squashed
    // The point that was pulled comes first, not the largest one
    const toReverse = k => { const all = k === 'squash' ? flats : turns, [x, y] = tag.g, d = o => Math.min(...o.polys.flat().map(p => Math.hypot(p.x - x, p.y - y))), i = all.map(d).reduce((m, v, i, a) => v < a[m] - 1e-3 ? i : m, 0); op = { k, a: op.a, b: op.b, part: i, ...(k === 'squash' ? { dir: way } : {}) }; list = all; };
    const choices = () => { if (op.k !== 'fold') { list = op.k === 'squash' ? flats : turns; return; } list = parts(s, op.a, op.b, op.dir); if (op.part >= list.length) op.part = 0; };
    const attempt = o => { try { return build({ ...data, open: true, steps: [...data.steps, { title: '', text: '', op: o }] }); } catch { return null; } };
    // A crease starts from the folded paper, so that the tap opens it at once
    const play = (from = 0) => { preview = attempt(op); if (!preview) return false; stage.locked = false; stage.yaw = stage.pitch = 0; t = from; this.animate(from, 1, from ? 800 : op.both || op.back ? 1500 : 1000, x => { t = x; this.paint(); }); return true; };
    const add = (o, g, to) => keep([{ ...words(o, g, to, s), op: o }]);
    const keep = more => { data.steps.push(...more); s = build({ ...data, open: true }); grips = corners(); op = null; preview = null; stage.locked = true; stage.yaw = stage.pitch = 0; stage.zoom = 1; stage.halt(); cancelAnimationFrame(this.raf); store(); idle(); this.paint(); v.querySelector('.bar b').animate([{ opacity: .15 }, { opacity: 1 }], 500); };
    const other = o => { preview = attempt(o); if (!preview) return; op = o; t = 0; panel.inert = true; this.animate(0, 1, 800, x => { t = x; this.paint(); }, () => { panel.inert = false; add(o); }); };

    const title = () => { v.querySelector('.bar b').textContent = data.steps.length ? `${data.steps.length} step${data.steps.length > 1 ? 's' : ''}` : 'First fold'; v.querySelector('.undo').disabled = !data.steps.length && !op; };
    const idle = note => {
      title(); panel.replaceChildren(el(`<div class="tools">${this.helper(note || (s.standing ? 'You see the paper flat. The next folds stand up too.' : data.steps.length ? 'Pull a corner again, or finish your model.' : 'Pull a corner to where it should land.'))}
        <div class="two"><button class="link turn" ${s.standing ? 'disabled' : ''}>Turn over</button><button class="link rot" ${s.standing ? 'disabled' : ''}>Turn by 45°</button></div>
        <button class="link ready" ${s.standing ? 'disabled' : ''}>Ready-made folds</button>
        <button class="go" ${data.steps.length ? '' : 'disabled'}>Finish the model</button></div>`));
      panel.querySelector('.turn').onclick = () => other({ k: 'turn' }); panel.querySelector('.rot').onclick = () => other({ k: 'rotate', deg: 45 });
      panel.querySelector('.ready').onclick = pick;
      panel.querySelector('.go').onclick = () => this.go('finish');
    };
    // Ready-made folds: a list with drawings, then the same preview as for a fold by hand
    const ready = (m, o) => { try { const more = steps(m, data, o); return { more, s: build({ ...data, open: true, steps: [...data.steps, ...more] }) }; } catch { return null; } };
    const pick = () => {
      const fits = new Map(MODS.map(m => [m, !!ready(m)])), all = [...fits.values()].every(Boolean);
      const d = el(`<div class="sheetup kit" role="dialog" aria-label="Ready-made folds"><div class="head"><b>Ready-made folds</b><button class="icon" aria-label="Close the list">${CLOSE}</button></div>
        ${all ? '' : this.helper('The dim ones do not fit the paper as it lies now.')}
        ${['Creases', 'Folds', 'Bases', 'Opening'].map(g => `<h3>${g}</h3><div class="mods">${MODS.filter(m => m.group === g).map(m => `<button data-id="${m.id}"${fits.get(m) ? '' : ' disabled'}>${icon(m, data.shape)}${m.name}</button>`).join('')}</div>`).join('')}</div>`);
      const shut = () => { d.remove(); panel.inert = false; panel.querySelector('.ready')?.focus({ preventScroll: true }); };
      d.querySelector('.icon').onclick = shut; d.onkeydown = e => { if (e.key === 'Escape') shut(); };
      d.querySelectorAll('.mods button').forEach(b => b.onclick = () => { shut(); module(MODS.find(m => m.id === b.dataset.id)); });
      panel.inert = true; v.append(d); d.querySelector('.icon').focus({ preventScroll: true });
    };
    const module = m => {
      const o = { turn: 0, dir: 'valley', back: m.group === 'Creases' }; let made;
      const show = () => {
        const next = ready(m, o); if (!next) return false;
        made = next; op = o; preview = made.s; stage.locked = false; stage.yaw = stage.pitch = 0; t = 0; title(); v.querySelector('.bar b').textContent = m.name;
        const n = made.s.steps.slice(data.steps.length).reduce((x, st) => x + Math.max(1, st.marks.length), 0), end = made.more.length;
        this.animate(0, end, Math.min(6500, 500 + 650 * n), x => { t = x; this.paint(); });
        const can = m.group === 'Folds', crease = `<button class="link crease1" aria-pressed="${o.back}">Only crease</button>`;
        panel.replaceChildren(el(`<div class="tools">${this.helper(m.text)}<div class="tabs dir"${m.one ? ' hidden' : ''}><button aria-pressed="${o.dir === 'valley'}">Towards you</button><button aria-pressed="${o.dir === 'mountain'}">Behind</button></div>
          ${m.turns > 1 ? `<div class="row3"><button class="link other">Other direction</button>${can ? crease : ''}</div>` : can ? `<div class="row3">${crease}</div>` : ''}
          <div class="nav"><button class="icon prev" aria-label="Cancel this fold">${CLOSE}</button><button class="go">${m.group === 'Creases' || o.back ? 'Keep these creases' : m.base ? 'Keep this base' : 'Keep this fold'}</button></div></div>`));
        const q = x => panel.querySelector(x), set = (k, x) => () => { const was = o[k]; o[k] = x; if (!show()) o[k] = was; }, [d1, d2] = panel.querySelectorAll('.dir button');
        d1.onclick = set('dir', 'valley'); d2.onclick = set('dir', 'mountain'); if (q('.other')) q('.other').onclick = set('turn', (o.turn + 1) % m.turns); if (can) q('.crease1').onclick = set('back', !o.back);
        q('.prev').onclick = cancel; q('.nav .go').onclick = () => keep(made.more);
        return true;
      };
      show();
    };
    const detail = () => {
      title(); const n = list.length, sq = op.k === 'squash', rev = sq || op.k === 'reverse', side = rev && !sq ? turns[op.part].inside : turns[0]?.inside, can = both => { const o = { ...op, both }; return !!attempt(o); };
      const pair = !rev && (op.both || (can(true) && !(op.back && lone(s, op, list)))), stand = rev || op.deg < 180 || s.standing || !!attempt({ ...op, both: false, deg: 90 });
      panel.replaceChildren(el(`<div class="tools"><div class="tabs dir"><button aria-pressed="${!rev && op.dir === 'valley'}">Towards you</button><button aria-pressed="${!rev && op.dir === 'mountain'}">Behind</button>${flats.length ? `<button class="flat2" aria-pressed="${sq}">Squash</button>` : ''}${turns.length ? `<button class="rev" aria-pressed="${rev && !sq}">${side ? 'Inside' : 'Around'}</button>` : ''}</div>
        <div class="row3">${n > 1 ? `<button class="link part">Part ${op.part + 1} of ${n}</button>` : ''}${rev ? '' : `<button class="link both" aria-pressed="${!!op.both}"${pair ? '' : ' disabled'}>Both sides</button>`}${s.standing || rev ? '' : `<button class="link crease1" aria-pressed="${!!op.back}">Only crease</button>`}</div>
        ${rev ? this.helper(sq ? 'The flap opens and is pressed flat.' : side ? 'The point goes in between its own layers.' : 'The point turns around its own layers.') : `<label class="slide${stand && !op.back ? '' : ' off'}">Stands<input type="range"${stand && !op.back ? '' : ' disabled'} min="20" max="${s.standing ? 170 : 180}" step="5" value="${op.deg}" aria-label="How far to fold, in degrees"><span class="deg"></span></label>`}
        <div class="nav"><button class="icon prev" aria-label="Cancel this fold">${CLOSE}</button><button class="go">Keep this fold</button></div></div>`));
      const q = x => panel.querySelector(x), again = from => { if (!play(from)) { op.both = false; play(); } detail(); };
      const [d1, d2] = panel.querySelectorAll('.dir button'), turn = d => () => { const was = { ...op }; if (op.k !== 'fold') op = { k: 'fold', a: op.a, b: op.b, deg: s.standing ? 90 : 180 }; op.dir = d; op.part = 0; choices(); if (!list.length) { op = was; choices(); q('.dir').classList.add('no'); setTimeout(() => panel.querySelector('.dir')?.classList.remove('no'), 400); return; } again(); };
      d1.onclick = turn('valley'); d2.onclick = turn('mountain'); for (const [c, k] of [['.rev', 'reverse'], ['.flat2', 'squash']]) if (q(c)) q(c).onclick = () => { if (op.k !== k) { toReverse(k); again(); } };
      if (q('.part')) q('.part').onclick = () => { op.part = (op.part + 1) % n; again(); };
      if (!rev) q('.both').onclick = () => { op.both = !op.both; again(); };
      if (q('.crease1')) q('.crease1').onclick = () => { op.back = !op.back; if (op.back) { op.deg = 180; if (lone(s, op, list)) op.both = false; } again(op.back && !op.both ? .5 : 0); };
      const r = q('input'); if (r) { const lab = () => { fill(r); q('.deg').textContent = +r.value === 180 ? 'Flat' : r.value + '°'; }; lab(); r.oninput = () => { cancelAnimationFrame(this.raf); op.deg = +r.value; lab(); const p = attempt(op) || (op.both && attempt({ ...op, both: false })); if (p) { preview = p; t = 1; this.paint(); } };
        // A middle fold that stands moves both halves; laid flat again, it can only move one
        r.onchange = () => { const could = !!panel.querySelector('.both:enabled'), now = can(true); if (now && !could) op.both = true; if (!now) op.both = false; detail(); preview = attempt(op); t = 1; this.paint(); }; }
      q('.prev').onclick = cancel; q('.nav .go').onclick = () => { if (rev) return keep([{ ...words({ ...op, inside: side }), op }]); if (op.back || !op.both) { if (!op.back) delete op.back; if (!op.both) delete op.both; } add(op, tag.g, tag.to); };
      if (!preview && !play()) cancel();
    };
    const cancel = () => { cancelAnimationFrame(this.raf); op = null; preview = null; stage.locked = true; stage.halt(); stage.yaw = stage.pitch = 0; stage.zoom = 1; idle(); this.paint(); };
    v.querySelector('.undo').onclick = () => { if (op) return cancel(); data.steps.pop(); s = build({ ...data, open: true }); grips = corners(); store(); idle(); this.paint(); };
    v.querySelector('.bar .icon').onclick = () => this.home();
    this.canvas.setAttribute('aria-label', 'Your paper. Pull a corner to fold it.');
    this.mount(v, art); idle(); this.fit();
  },

  // Name, how it stands, eyes, texts
  finish() {
    const W = this.work, data = W.data; let shown;
    const v = el(`<section class="view finish"><div class="scroll"><div class="art"></div><div class="panel">
      <div class="two"><button class="link tip"${data.steps.some(s => ['box', 'pull'].includes(s.op.k) || s.op.deg < 180 && !s.op.back && s.op.k === 'fold') ? '' : ' hidden'}>Tip forward</button><button class="link roll">Tip sideways</button></div>
      <label class="field">Name<input id="name" maxlength="40" placeholder="What did you fold?"></label>
      <div class="two"><button class="link repaper">Colours, pattern</button><button class="link eyes"></button></div>
      <details class="field"><summary>Texts of the ${data.steps.length} step${data.steps.length > 1 ? 's' : ''}</summary>${data.steps.map((s, i) => `<fieldset><legend>Step ${i + 1}</legend><input id="t${i}" maxlength="60" aria-label="Title of step ${i + 1}"><textarea id="x${i}" rows="2" maxlength="300" aria-label="Text of step ${i + 1}"></textarea></fieldset>`).join('')}</details>
      <p class="err" role="alert"></p><button class="go">${W.gift ? 'Add to my library' : 'Save the model'}</button></div></div>
      <div class="bar"><button class="icon" aria-label="Back">${BACK}</button></div></section>`);
    const $ = q => v.querySelector(q), keepDraft = () => { if (!W.gift) draft.set({ id: W.id, data }); };
    const refresh = () => {
      const L = LOOKS[data.bg]; v.style.setProperty('--bg', L.bg); v.style.setProperty('--on', L.ink); $('.eyes').textContent = data.eyes?.length ? 'Change the eyes' : 'Add eyes';
      shown = build(data); const { yaw, pitch, zoom } = this.stage; this.stage.model(look(data), shown); Object.assign(this.stage, { yaw, pitch, zoom }); this.paint();
    };
    const stand = () => { if (!data.stand) { const w = shown.steps.at(-1).view; data.stand = [w.rx, w.rz || 0]; } };
    $('.tip').onclick = () => { stand(); data.stand[0] = (data.stand[0] + 90) % 360; keepDraft(); refresh(); };
    $('.roll').onclick = () => { stand(); data.stand[1] = (data.stand[1] + 45) % 360; keepDraft(); refresh(); };
    $('.eyes').onclick = () => this.go('eyes'); $('.repaper').onclick = () => this.go('paper', true);
    $('#name').value = data.name; $('#name').oninput = e => { data.name = e.target.value; $('.err').textContent = ''; keepDraft(); };
    data.steps.forEach((s, i) => { const a = $('#t' + i), b = $('#x' + i); a.value = s.title; b.value = s.text; a.oninput = () => { s.title = a.value; keepDraft(); }; b.oninput = () => { s.text = b.value; keepDraft(); }; });
    $('.icon').onclick = () => this.back();
    $('.go').onclick = async () => {
      const err = $('.err'), go = $('.go'); err.textContent = '';
      if (!data.name.trim()) { err.textContent = 'Give the model a name first.'; $('#name').focus(); return; }
      go.disabled = true; go.textContent = 'Saving…';
      const place = await saveModel(W.id, clean(data));
      if (place === 'none') { go.disabled = false; go.textContent = 'Try again'; err.textContent = 'This browser cannot store the model. Your draft is still open.'; return; }
      if (!W.gift) draft.set(null); this.stack = [['library']]; this.go('saved', W.id, place);
    };
    this.stage.yaw = this.stage.pitch = 0; this.stage.zoom = 1; this.stage.model(look(data), build(data));
    this.mount(v, $('.art')); this.paint = () => this.stage.draw(99, { fit: .84, lift: -.05 }); refresh(); this.fit();
  },

  saved(id, place) {
    const m = this.find(id);
    const v = el(`<section class="view done" style="--bg:${m.bg};--on:${m.ink}"><div class="bar"><button class="icon" aria-label="Back to all models">${CLOSE}</button></div><div class="art"></div>
      <div class="say"><h2>${m.name} is ready!</h2><p>${place === 'shared' ? 'It is in the library now.' : 'It is saved on this device. Send the code to add it to a friend’s library.'}</p></div>
      <div class="foot" style="padding-top:22px"><button class="go share">Copy the code for friends</button><button class="again">Look at the model</button></div></section>`);
    v.querySelector('.icon').onclick = () => this.home(); v.querySelector('.again').onclick = () => { this.stack.pop(); this.go('model', id); };
    v.querySelector('.share').onclick = e => this.share(m, e.currentTarget);
    this.use(m, m.name); this.mount(v, v.querySelector('.art')); this.paint = () => this.stage.draw(99, { fit: 1 });
    this.fit(); this.stage.yaw = 360; this.turnTo(0, 0, 2800, true);
  },
  // Copy where the browser allows it, else show the code to copy by hand
  async share(m, button) {
    const code = await toCode(m.data);
    try { await navigator.clipboard.writeText(code); if (button) { const old = button.innerHTML; button.textContent = 'Copied'; setTimeout(() => { button.innerHTML = old; }, 1800); } return; } catch {}
    const v = el(`<div class="sheetup" role="dialog" aria-label="Code for friends"><p><b>Code for friends</b><br>Select all of it and copy it.</p><textarea rows="5" readonly></textarea><button class="go">Done</button></div>`), a = v.querySelector('textarea');
    a.value = code; v.querySelector('.go').onclick = () => v.remove(); this.root.append(v); a.focus(); a.select();
    try { if (document.execCommand('copy')) v.querySelector('p').innerHTML = '<b>Copied</b><br>Paste it into a message to your friend.'; } catch {}
  },
  editModel(m) { this.work = { id: m.id, data: structuredClone(m.data) }; this.go('paper'); },
  async removeModel(m, b) { if (b.dataset.sure) { b.disabled = true; if (await dropModel(m.id)) return this.home(); b.disabled = false; b.textContent = 'Not possible here'; return; } b.dataset.sure = 1; b.textContent = 'Really delete?'; },
};
