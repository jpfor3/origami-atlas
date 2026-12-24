import { MODELS, FOLDS } from './folds.js';
import { THEMES, theme, setTheme } from './themes.js';
import { Stage, sheetOf, forget } from './stage.js';
import { makerScreens } from './maker.js';
import { own, connect, eyesFor } from './store.js';
import { eyeScreen } from './eyes.js';
import { LOOKS } from './custom.js';
const every = () => [...MODELS, ...own.values()], find = id => own.get(id) || MODELS.find(m => m.id === id);
const facts = m => { const n = sheetOf(m).steps.length; return [n && `${n} step${n > 1 ? 's' : ''}`, m.min && `${m.min} min`].filter(Boolean).join(', '); };
const plain = h => new DOMParser().parseFromString(h, 'text/html').body.textContent;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const BACK = svg('M15 4 7 12l8 8'), CLOSE = svg('M5 5l14 14M19 5 5 19'), PLAY = svg('M7 4v16l13-8z'), PAUSE = svg('M8 5v14M16 5v14');
const lineSvg = k => `<svg viewBox="0 0 90 12" aria-hidden="true">${({ valley: ['v'], mountain: ['m'], pleat: ['v', 'm'] }[k] || ['v']).map((t, i, a) => `<path d="M0 ${a.length > 1 ? 3 + i * 6 : 6}H90" fill="none" stroke-width="2" stroke="var(--${t === 'v' ? 'valley' : 'mountain'})" stroke-dasharray="${t === 'v' ? '9 5' : '13 4 3 4'}"/>`).join('')}</svg>`;

// The models this person likes. Kept in this browser only.
const KEY = 'crease-favourites';
const liked = new Set((() => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } })());
const like = id => { if (!liked.delete(id)) liked.add(id); try { localStorage.setItem(KEY, JSON.stringify([...liked])); } catch {} return liked.has(id); };
// How many models stand side by side in the library: 2, 3 or 4
const COLS = 'crease-columns';
let cols = (() => { try { const n = +localStorage.getItem(COLS); return [2, 3, 4].includes(n) ? n : 2; } catch { return 2; } })();
const colsIcon = n => { const w = (18 - (n - 1) * 2) / n; let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d += `<rect x="${(3 + x * (w + 2)).toFixed(2)}" y="${(3 + y * (w + 2)).toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${(w / 5).toFixed(2)}"/>`; return `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; };
const fill = r => r.style.setProperty('--p', (r.value / r.max) * 100 + '%');
const HEART = svg('M12 20S4 14.6 4 9.1A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 8 2.5C20 14.6 12 20 12 20z');
const helper = text => `<p class="tip">${text}</p>`;
// Camera positions, counted from the front of the model
const SIDES = [['Front', 0, 6], ['Side', 90, 6], ['Back', 180, 6], ['Top', 0, 86], ['Below', 0, -86]];

// Small pictures for lists, all drawn by one hidden 3D stage
const thumbs = new Map(), shown = new Map(); let maker;
function thumb(m, w, h, opt = {}) {
  const key = (m.key || m.id) + w + 'x' + h;
  if (!thumbs.has(key)) {
    maker ||= new Stage(document.createElement('canvas'), w, h, 2);
    maker.size(w, h); maker.model(m); maker.zoom = 1; maker.yaw = m.t ? -58 : 0; maker.pitch = m.t ? -36 : 0; maker.draw(m.t ?? 99, opt);
    shown.set(key, m); thumbs.set(key, maker.r.domElement.toDataURL());
  }
  return thumbs.get(key);
}

class App {
  constructor(root, start) {
    this.root = root; this.stack = [];
    this.canvas = document.createElement('canvas'); this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.stage = new Stage(this.canvas, 390, 400);
    this.stage.drag(this.canvas, () => this.paint(), () => this.touched());
    let from; this.canvas.addEventListener('pointerdown', e => { from = e.isPrimary && [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', e => { if (!from || !this.tapped || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) return; from = null; const r = this.canvas.getBoundingClientRect(); this.tapped((e.clientX - r.left) / r.width * this.stage.w, (e.clientY - r.top) / r.height * this.stage.h); });
    this.canvas.addEventListener('dblclick', () => this.tapped || this.turnTo(0, 0));
    this.filter = 'All'; this.query = '';
    new ResizeObserver(() => this.fit()).observe(root);
    this.feedback();
    this.go(...start);
  }
  // Everything that can be pressed dims under the finger and lights up again when the tap counted.
  // The editor rebuilds its buttons on a tap, so the light goes to the button that took the place.
  feedback() {
    const root = this.root, hit = e => e.target.closest?.('button:enabled, summary'), like = b => [...root.querySelectorAll(b.tagName)].filter(x => x.className === b.className);
    let down, was;
    const up = () => { down?.classList.remove('down'); down = null; };
    root.addEventListener('pointerdown', e => { up(); down = hit(e); down?.classList.add('down'); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up);
    root.addEventListener('click', e => { up(); const b = hit(e); was = b && { b, view: root.firstChild, all: like(b).length, i: like(b).indexOf(b) }; }, true);
    root.addEventListener('click', () => {
      if (!was || root.firstChild !== was.view) return;
      const now = like(was.b), b = was.b.isConnected ? was.b : now.length === was.all ? now[was.i] : null; was = null;
      b?.animate([{ opacity: .5, ...(calm.matches ? {} : { transform: 'scale(.97)' }) }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
    });
  }
  get helper() { return helper; }
  find(id) { return find(id); }
  home() { this.stack = []; this.go('library'); }
  go(name, ...a) { this.stack.push([name, ...a]); this.show(); }
  back(fallback = ['library']) { this.stack.pop(); if (!this.stack.length) this.stack.push(fallback); this.show(); }
  show() {
    cancelAnimationFrame(this.raf); cancelAnimationFrame(this.spin); this.stage.halt(); this.paint = () => {}; this.tapped = null; this.touched = () => cancelAnimationFrame(this.spin); this.stage.freeWheel = this.stage.locked = false; this.canvas.style.visibility = '';
    const [name, ...a] = this.stack.at(-1);
    this[name](...a);
  }
  mount(view, box) { this.root.replaceChildren(view); if (box) { box.prepend(this.canvas); this.box = box; } else this.box = null; }
  fit() { if (this.box && this.box.clientWidth) { this.stage.size(this.box.clientWidth, this.box.clientHeight); this.paint(); } }
  use(m, label) { this.stage.model(m); this.stage.yaw = this.stage.pitch = 0; this.stage.zoom = 1; this.canvas.setAttribute('aria-label', plain(label) + '. Drag or use the arrow keys to turn it, plus and minus to zoom.'); }
  // Swing the camera to a yaw and pitch (offsets from the model's own view), the short way round
  turnTo(yaw, pitch, ms = 600, long = false) {
    const g = this.stage, y0 = g.yaw, p0 = g.pitch, z0 = g.zoom; let dy = yaw - y0;
    if (!long) dy = ((dy + 180) % 360 + 360) % 360 - 180;
    cancelAnimationFrame(this.spin); g.halt();
    const at = k => { k = k * k * (3 - 2 * k); g.yaw = y0 + dy * k; g.pitch = p0 + (pitch - p0) * k; g.zoom = z0 + (1 - z0) * k; this.paint(); };
    if (calm.matches) return at(1);
    let t0; const tick = now => { t0 ??= now; const k = Math.min(1, (now - t0) / ms); at(k); if (k < 1) this.spin = requestAnimationFrame(tick); };
    this.spin = requestAnimationFrame(tick);
  }
  // Plays a fold. It is the content, not decoration, so it also plays under "Reduce motion".
  // Slow phones get a longer film instead of a jump: one picture never covers more than 60 ms.
  animate(from, to, ms, set, end) {
    cancelAnimationFrame(this.raf);
    let last, done = 0;
    const tick = now => {
      if (last !== undefined) done += Math.min(60, Math.max(0, now - last));
      last = now;
      const k = Math.min(1, done / Math.max(1, ms));
      set(from + (to - from) * k);
      if (k < 1) this.raf = requestAnimationFrame(tick); else end?.();
    };
    this.raf = requestAnimationFrame(tick);
  }

  library() {
    const v = el(`<section class="view lib"><div class="top"><div class="row"><h2>Crease</h2><div class="themes" role="group" aria-label="Theme">${Object.entries(THEMES).map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === theme}" aria-label="${t.name}" title="${t.name}: ${t.about}"><i style="background:linear-gradient(135deg,${t.swatch[0]} 50%,${t.swatch[1]} 50%)"></i><span>${t.name}</span></button>`).join('')}</div></div><div class="doors"><button class="new">${svg('M12 5v14M5 12h14')}Make your own</button><button class="link">Fold guide</button></div>
      <div class="find"><input type="search" aria-label="Search models" placeholder="Search models"><div class="cols" role="group" aria-label="Models side by side">${[2, 3, 4].map(n => `<button data-n="${n}" aria-label="${n} columns" title="${n} columns">${colsIcon(n)}</button>`).join('')}</div></div><div class="chips">${['All', 'Favourites', 'Easy', 'Medium', 'Hard', 'Expert'].map(l => `<button>${l}</button>`).join('')}</div></div><div class="mosaic"></div></section>`);
    const grid = v.querySelector('.mosaic'), input = v.querySelector('input');
    const list = () => {
      grid.dataset.cols = cols; v.querySelectorAll('.cols button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === cols));
      v.querySelectorAll('.chips button').forEach(b => b.setAttribute('aria-pressed', b.textContent === this.filter));
      const q = this.query.trim().toLowerCase(), hits = [...own.values(), ...MODELS].filter(m => (this.filter === 'All' || (this.filter === 'Favourites' ? liked.has(m.id) : m.level === this.filter)) && (plain(m.name) + m.jp).toLowerCase().includes(q));
      grid.replaceChildren(...hits.map((m, i) => {
        const wide = cols === 2 && (i === 0 || (i === hits.length - 1 && i % 2 === 1));
        const b = el(`<button class="sheet${wide ? ' wide' : ''}" style="--bg:${m.bg};--on:${m.ink}"><img alt="" src="${wide ? thumb(m, 390, 225, { fit: 1.1, lift: .02 }) : thumb(m, 195, 195, { fit: .98, lift: .1 })}"><span><b>${m.name}</b><small>${facts(m)}</small></span></button>`);
        b.onclick = () => this.go('model', m.id); return b;
      }));
      if (!hits.length) grid.prepend(el(`<p class="none">${this.filter === 'Favourites' && !q ? 'No favourites yet. Open a model and tap the heart to save it here.' : 'No model fits. Try another word or choose All.'}</p>`));
    };
    v.querySelectorAll('.chips button').forEach(b => b.onclick = () => { this.filter = b.textContent; list(); });
    input.value = this.query; input.oninput = () => { this.query = input.value; list(); };
    v.querySelectorAll('.cols button').forEach(b => b.onclick = () => { cols = +b.dataset.n; try { localStorage.setItem(COLS, cols); } catch {} for (const a of apps) if (a.root.querySelector('.lib')) a.relist(); });
    v.querySelector('.new').onclick = () => this.go('create');
    v.querySelector('.link').onclick = () => this.go('guide', 'valley');
    v.querySelectorAll('.themes button').forEach(b => b.onclick = () => dress(b.dataset.k));
    this.relist = list; this.mount(v); list();
    const chips = v.querySelector('.chips'), on = chips.querySelector('[aria-pressed=true]'); if (on.offsetLeft + on.offsetWidth > chips.clientWidth) chips.scrollLeft = on.offsetLeft - 20;
  }

  model(id, flat = false) {
    if (!find(id)) return this.home();
    const m = find(id), s = sheetOf(m), n = s.steps.length;
    const v = el(`<section class="view model" style="--bg:${m.bg};--on:${m.ink}">
      <div class="bar"><button class="icon" aria-label="Back">${BACK}</button><button class="link end look">Eyes</button>${m.own ? '<button class="link edit">Edit</button><button class="link share">Share</button><button class="link del">Delete</button>' : ''}</div>
      <div class="name"><h2>${m.name}</h2><p>${m.level}${m.min ? `, ${m.min} min` : ''}<br>${m.sheet} paper</p></div><div class="jp" lang="ja">${m.jp}</div><div class="art"></div>
      <div class="foot"><div class="sides" role="group" aria-label="View from"><div class="hint">Drag to turn, pinch to zoom</div>${SIDES.map(x => `<button>${x[0]}</button>`).join('')}</div>
      ${n ? `<div class="tabs"><button>3D model</button><button>Crease pattern</button></div><label class="slide">Flat<input type="range" min="0" max="${n}" step="any" value="${n}">Folded</label><div class="begin"><button class="heart" aria-label="Favourite">${HEART}</button><button class="go">Start folding, ${n} step${n > 1 ? 's' : ''}</button></div>` : ''}</div></section>`);
    const art = v.querySelector('.art'), sides = [...v.querySelectorAll('.sides button')], hint = v.querySelector('.hint'); let p = n;
    const mark = b => sides.forEach(x => x.setAttribute('aria-pressed', x === b));
    v.querySelector('.bar .icon').onclick = () => this.back();
    const heart = v.querySelector('.heart'), beat = on => { heart.setAttribute('aria-pressed', on); heart.title = on ? 'Remove from favourites' : 'Save to favourites'; };
    if (heart) { beat(liked.has(id)); heart.onclick = () => beat(like(id)); }
    v.querySelector('.look').onclick = () => this.go('eyes', id);
    if (m.own) { v.querySelector('.edit').onclick = () => this.editModel(m); v.querySelector('.share').onclick = e => this.share(m, e.currentTarget); v.querySelector('.del').onclick = e => this.removeModel(m, e.currentTarget); }
    this.use(m, `${m.name}, 3D model`); this.mount(v, art); this.stage.freeWheel = true;
    this.touched = () => { cancelAnimationFrame(this.spin); hint.classList.add('gone'); mark(); };
    this.paint = () => this.stage.draw(p, { fit: 1.02, lift: innerHeight < 720 && build.solo ? -.02 : 0 });
    sides.forEach((b, k) => b.onclick = () => {
      if (p < n) { p = n; r.value = n; fill(r); }
      this.paint(); hint.classList.add('gone'); mark(b);
      const [, yaw, pitch] = SIDES[k], w = this.stage.view;
      this.turnTo((s.front || 0) - yaw - w.yaw, pitch - w.pitch);
    });
    let r;
    if (n) {
      const slide = v.querySelector('.slide'), [a, b] = v.querySelectorAll('.tabs button'); r = slide.querySelector('input'); fill(r);
      r.oninput = () => { p = +r.value; fill(r); this.paint(); };
      const xs = s.outline.map(q => q[0]), ys = s.outline.map(q => q[1]), W = Math.max(...xs), H = Math.max(...ys), P = q => `${q[0].toFixed(3)},${(-q[1]).toFixed(3)}`;
      const plan = el(`<svg class="plan" viewBox="${-W - .04} ${-H - .04} ${2 * W + .08} ${2 * H + .08}" role="img" aria-label="Crease pattern: blue dashed lines are valley folds, pink lines are mountain folds"><polygon points="${s.outline.map(P).join(' ')}" fill="#e9e7e2"/>${s.creases.map(c => `<path d="M${P(c.a)}L${P(c.b)}" stroke="${c.valley ? '#1769ff' : '#c4156f'}" stroke-width=".014" stroke-dasharray="${c.valley ? '.045 .025' : '.06 .02 .012 .02'}"/>`).join('')}</svg>`);
      const legend = 'Blue: fold towards you. Pink: fold away.', turn = hint.textContent;
      const tab = f => { this.stack.at(-1)[2] = f; a.setAttribute('aria-pressed', !f); b.setAttribute('aria-pressed', f); for (const e of [this.canvas, slide, v.querySelector('.sides')]) e.style.visibility = f ? 'hidden' : ''; hint.textContent = f ? legend : turn; hint.classList.toggle('gone', false); f ? art.append(plan) : plan.remove(); };
      a.onclick = () => tab(false); b.onclick = () => tab(true); tab(flat);
      v.querySelector('.go').onclick = () => this.go('step', id, 0);
    }
    this.fit();
    if (!flat) { this.stage.yaw = 360; this.turnTo(0, 0, 2600, true); }   // one slow turn shows that the model is 3D
  }

  step(id, i, t0) {
    const m = find(id), s = sheetOf(m), n = s.steps.length, st = s.steps[i], f = FOLDS.find(x => x.id === st.fold);
    const v = el(`<section class="view step" style="--bg:${m.bg};--on:${m.ink}"><div class="bar"><button class="icon" aria-label="Close the instructions">${CLOSE}</button><div class="prog" role="img" aria-label="Step ${i + 1} of ${n}">${s.steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="art"><button class="goal"><img alt="" src="${thumb(m, 92, 76, { fit: 1 })}">Finished</button></div><div class="panel"><h2><small>Step ${i + 1} of ${n}</small>${st.title}</h2><p>${st.text}</p>
      ${f ? `<button class="kind">${lineSvg(f.id)}${f.name}<span>How it works</span></button>` : '<div></div>'}
      <label class="slide"><button class="icon" aria-label="Play this fold"></button><input type="range" min="0" max="1" step="any" aria-label="Progress of this fold"></label>
      <div class="nav"><button class="icon prev" aria-label="Previous step" ${i ? '' : 'disabled'}>${BACK}</button><button class="go">${i < n - 1 ? 'Next step' : 'Finish'}</button></div></div></section>`);
    const r = v.querySelector('input'), play = v.querySelector('.slide .icon'); let t = t0 ?? 0, busy = false;
    const icon = () => { play.innerHTML = busy ? PAUSE : PLAY; play.setAttribute('aria-label', busy ? 'Pause' : 'Play this fold'); };
    const set = x => { t = x; r.value = x; fill(r); this.paint(); };
    const stop = () => { cancelAnimationFrame(this.raf); busy = false; icon(); };
    const run = () => { const from = t > .98 ? 0 : t; busy = true; icon(); this.animate(from, 1, (1 - from) * Math.min(7000, 1500 + 700 * Math.max(0, st.marks.length - 1)), set, () => { busy = false; icon(); }); };
    if (!this.canvas.isConnected || this.stage.m !== m) this.use(m, '');
    this.canvas.setAttribute('aria-label', plain(`${m.name}, step ${i + 1}: ${st.title}. Drag to turn it.`)); this.turnTo(0, 0, 300);
    this.mount(v, v.querySelector('.art'));
    this.paint = () => this.stage.draw(i + Math.min(t, .99999), { marks: true, fit: .95, lift: -.04 });
    r.oninput = () => { stop(); t = +r.value; fill(r); this.paint(); };
    play.onclick = e => { e.preventDefault(); busy ? stop() : run(); };
    const to = k => { stop(); this.stack.at(-1)[2] = k; this.stack.at(-1)[3] = undefined; this.show(); };
    v.querySelector('.bar .icon').onclick = () => this.back(['model', id]);
    v.querySelector('.prev').onclick = () => to(i - 1);
    v.querySelector('.nav .go').onclick = () => i < n - 1 ? to(i + 1) : (stop(), this.stack.pop(), this.go('done', id));
    if (f) v.querySelector('.kind').onclick = () => { this.stack.at(-1)[3] = t; this.go('guide', f.id); };
    v.querySelector('.goal').onclick = () => { this.stack.at(-1)[3] = t; this.go('model', id); };
    icon(); this.fit(); set(t);
    if (t0 === undefined) this.raf = requestAnimationFrame(() => { const w = performance.now(); const wait = now => now - w < 900 ? this.raf = requestAnimationFrame(wait) : run(); wait(w); });
  }

  done(id) {
    const m = find(id);
    const v = el(`<section class="view done" style="--bg:${m.bg};--on:${m.ink}"><div class="bar"><button class="icon" aria-label="Back to all models">${CLOSE}</button></div>
      <div class="art"></div><div class="say"><h2>${m.own ? `${m.name} is folded!` : `You folded a ${m.name.toLowerCase()}!`}</h2></div>
      <div class="foot" style="padding-top:22px"><button class="go">Choose the next model</button><button class="again">Fold it again</button></div></section>`);
    this.use(m, `${m.name}, finished 3D model`); this.mount(v, v.querySelector('.art')); this.stage.freeWheel = true;
    this.paint = () => this.stage.draw(99, { fit: 1 });
    const home = () => this.home();
    v.querySelector('.icon').onclick = v.querySelector('.go').onclick = home;
    v.querySelector('.again').onclick = () => { this.stack.pop(); this.go('step', id, 0); };
    this.fit(); this.stage.yaw = 360; this.turnTo(0, 0, 3200, true);
  }

  guide(id, t0) {
    const f = FOLDS.find(x => x.id === id);
    const v = el(`<section class="view guide" style="--bg:${f.bg}"><div class="bar"><button class="icon" aria-label="Back">${BACK}</button><b>Fold guide</b></div><div class="art"></div>
      <div class="panel"><h2>${f.name}<small lang="ja">${f.jp}</small></h2><div class="legend">${lineSvg(id)}${f.line}</div><p>${f.text}</p>${helper(f.tip)}
      <label class="slide">Open<input type="range" min="0" max="1" step="any" aria-label="Progress of the fold">Folded</label>
      <div class="pick">${FOLDS.map(x => `<button aria-pressed="${x === f}"><img alt="" src="${thumb(x, 100, 72, { fit: .95 })}">${x.name}</button>`).join('')}</div></div></section>`);
    const r = v.querySelector('input'); let t = t0 ?? 0;
    const set = x => { t = x; r.value = x; fill(r); this.paint(); };
    this.use(f, `${f.name}, 3D demo`); this.stage.yaw = -58; this.stage.pitch = -36;
    this.mount(v, v.querySelector('.art'));
    this.paint = () => this.stage.draw(Math.min(t, .99999), { marks: true, fit: 1.05 });
    r.oninput = () => { cancelAnimationFrame(this.raf); t = +r.value; fill(r); this.paint(); };
    v.querySelector('.bar .icon').onclick = () => this.back();
    v.querySelectorAll('.pick button').forEach((b, k) => b.onclick = () => { this.stack.at(-1)[1] = FOLDS[k].id; this.stack.at(-1)[2] = undefined; this.show(); });
    const on = v.querySelectorAll('.pick button')[FOLDS.indexOf(f)], row = v.querySelector('.pick'); row.scrollLeft = on.offsetLeft - 143;
    this.fit(); set(t);
    if (t0 === undefined) this.animate(0, 1, 2200, set);
  }
}

for (const s of [makerScreens, eyeScreen]) Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(s));
for (const m of MODELS) eyesFor(m);

const SCREENS = [
  ['Library', ['library']],
  ['Model, from every side', ['model', 'swan']],
  ['Folding step', ['step', 'kabuto', 3, .22]],
  ['Fold guide', ['guide', 'mountain', .4]],
];
// Change the look everywhere, without losing the place in the list
function dress(k) {
  if (k === theme) return; setTheme(k); thumbs.clear(); maker?.dress();
  own.forEach(m => { const L = LOOKS[m.data.bg]; m.bg = L.bg; m.ink = L.ink; });
  for (const a of apps) { const y = a.root.querySelector('.lib')?.scrollTop; a.stage.dress(); a.show(); const l = a.root.querySelector('.lib'); if (l) { l.scrollTop = y; l.querySelector(`.themes [data-k=${k}]`)?.focus({ preventScroll: true }); } }
}
const board = document.getElementById('board'), only = new URLSearchParams(location.search).get('screen');
const apps = [];
function build() {
  const solo = only !== null || innerWidth < 640;
  if (build.solo === solo) return layout();
  build.solo = solo; document.body.classList.toggle('solo', solo);
  apps.forEach(a => { cancelAnimationFrame(a.raf); a.stage.r.dispose(); a.stage.r.forceContextLoss(); }); apps.length = 0; board.replaceChildren();
  for (const [cap, start] of solo ? [SCREENS[+only || 0]] : SCREENS) {
    const s = el(`<figure class="slot"><div class="scaler"><div class="phone"></div></div><figcaption>${cap}</figcaption></figure>`);
    board.append(s); layout(); apps.push(new App(s.querySelector('.phone'), start.slice()));
  }
}
function layout() {
  const w = Math.min(1736, document.documentElement.clientWidth) - 56, cols = w > 1080 ? 4 : 2, k = Math.min(1, (w - 28 * (cols - 1) - 4) / cols / 390);
  for (const s of board.querySelectorAll('.slot')) { const b = s.querySelector('.scaler'); b.style.setProperty('--k', k); s.style.width = build.solo ? '' : 390 * k + 'px'; b.style.height = build.solo ? '' : 844 * k + 'px'; }
}
addEventListener('resize', build);
// A picture finished loading: small pictures and open models with it are drawn again
addEventListener('picture', () => {
  for (const [k, m] of shown) if (m.image) thumbs.delete(k);
  for (const a of apps) { const g = a.stage; if (g.m?.image) { const { yaw, pitch, zoom, s } = g; g.model(g.m, s); Object.assign(g, { yaw, pitch, zoom }); a.paint(); } if (a.stack.at(-1)[0] === 'library') a.relist(); }
});
addEventListener('models', () => { own.forEach((m, id) => forget(id)); apps.forEach(a => { if (a.stack.at(-1)[0] === 'library' && !a.root.contains(document.activeElement?.closest?.('input'))) a.show(); else if (a.stack.at(-1)[0] === 'library') a.relist(); }); });
try { build(); connect(); self.__apps = apps; } catch (e) {
  // Only blame the device when it really has no WebGL
  const gl = (() => { try { const c = document.createElement('canvas'); return c.getContext('webgl2') || c.getContext('webgl'); } catch { return null; } })();
  board.innerHTML = `<p class="wait">${gl ? 'The app could not start. Reload the page in a moment.' : 'This device cannot draw 3D graphics. Open the page in a browser with WebGL.'}</p>`; console.error(e);
}
