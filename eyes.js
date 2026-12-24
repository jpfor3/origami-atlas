// Put eyes on a finished model: tap the paper, tap an eye to take it away. For models of the library and for the one being made.
import { build, dressOf, clean, EYES } from './custom.js';
import { saveModel, draft, eyesFor } from './store.js';
import { sheetOf } from './stage.js';
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
export const eyeScreen = {
  eyes(id) {
    const W = id ? null : this.work, m = id ? this.find(id) : { ...dressOf(W.data), id: 'draft', name: 'Your model' }; if (!m) return this.home();
    const s = id ? sheetOf(m) : build(W.data), given = id && !m.own ? m.given : undefined, drawn = !!(s.dots || s.face || given), stage = this.stage, was = JSON.stringify(m.eyes);
    let list = m.eyes && m.eyes.map(e => ({ ...e })), kind = list?.at(-1)?.kind || 'round', r = list?.at(-1)?.r || .04, pair = true;
    const v = el(`<section class="view make eyesv" style="--bg:${m.bg};--on:${m.ink}"><div class="bar"><button class="icon" aria-label="Back without saving"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button><b>Eyes</b></div>
      <div class="art"></div><div class="panel"><div class="tools"><p class="tip" role="status"></p><div class="tabs kinds">${['Dot', 'Round', 'Happy', 'Sleepy'].map(x => `<button>${x}</button>`).join('')}</div>
      <label class="slide">Size<input type="range" min=".012" max=".12" step=".002" value="${r}"></label>
      <div class="two"><button class="link pair">Both sides</button><button class="link none2">Remove all</button></div><p class="err" role="alert"></p><button class="go">Done</button></div></div></section>`);
    const $ = q => v.querySelector(q), size = $('input'), kinds = [...v.querySelectorAll('.kinds button')], say = t => { $('.tip').textContent = t; }, tip = 'Tap the paper where an eye should be. Tap an eye to remove it. Drag to turn.';
    const show = () => { m.eyes = list; kinds.forEach((b, i) => b.setAttribute('aria-pressed', EYES[i] === kind)); $('.pair').setAttribute('aria-pressed', pair); fill(size);
      const some = list ? list.length : drawn; $('.none2').textContent = !some && drawn ? 'Original eyes' : 'Remove all'; $('.none2').disabled = !some && !drawn; this.paint(); };
    const near = h => list.findIndex(e => e.side === h.side && Math.hypot(e.p[0] - h.p[0], e.p[1] - h.p[1]) < Math.max(e.r * 1.15, .03));
    this.stage.model(m, s); stage.yaw = stage.pitch = 0;
    this.tapped = (x, y) => {
      const h = stage.pick(x, y); if (!h) return say('There is no paper. Tap on the model.'); list ||= [];
      const at = near(h), other = pair && stage.twin(at >= 0 ? list[at] : h);
      if (at >= 0) { list.splice(at, 1); const k = other ? near(other) : -1; if (k >= 0) list.splice(k, 1); say(tip); }
      else if (list.length + (other ? 2 : 1) > 12) say('Twelve eyes are the most a model can have.');
      else { for (const e of other ? [h, other] : [h]) if (near(e) < 0) list.push({ p: e.p.map(q => Math.round(q * 1e4) / 1e4), side: e.side, r, kind }); say(pair && !other ? 'No matching place in sight for the second eye. Tap to place it yourself.' : tip); }
      show();
    };
    kinds.forEach((b, i) => b.onclick = () => { kind = EYES[i]; list?.forEach(e => { e.kind = kind; }); show(); });
    size.oninput = () => { r = +size.value; list?.forEach(e => { e.r = r; }); show(); };
    $('.pair').onclick = () => { pair = !pair; show(); };
    $('.none2').onclick = () => { list = (list ? list.length : drawn) ? [] : given?.map(e => ({ ...e })); say(tip); show(); };
    $('.icon').onclick = () => { if (id) m.eyes = was && JSON.parse(was); this.back(); };
    $('.go').onclick = async () => {
      if (W) { if (list?.length) W.data.eyes = list; else delete W.data.eyes; if (!W.gift) draft.set({ id: W.id, data: W.data }); return this.back(); }
      if (!m.own) { eyesFor(m, given && JSON.stringify(list) === JSON.stringify(given) ? undefined : list); return this.back(); }
      if (JSON.stringify(list) === was) return this.back();
      const go = $('.go'), data = { ...m.data, eyes: list || [] }; go.disabled = true; go.textContent = 'Saving…';
      if (await saveModel(id, clean(data)) === 'none') { go.disabled = false; go.textContent = 'Try again'; $('.err').textContent = 'This browser cannot store the eyes.'; return; }
      this.back();
    };
    this.canvas.setAttribute('aria-label', 'The finished model. Tap to place an eye, drag to turn it.');
    this.mount(v, $('.art')); stage.freeWheel = true; this.paint = () => stage.draw(99, { fit: .9, lift: -.04 }); say(tip); show(); this.fit();
  },
};
