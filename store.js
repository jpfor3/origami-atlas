// Where own models live: the shared library (page database or the home server) or, if that is closed, this browser.
import { clean, entry, eyesOf } from './custom.js';
const KEY = 'crease-models', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch { return false; } };
const local = read(); let shared = {}, remote = null, seen = '';
export const own = new Map();
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; };
// Eyes on the built-in models stay in this browser. No entry: the eyes the model came with; empty: none.
const EYES = 'crease-eyes', placed = (() => { try { return JSON.parse(localStorage.getItem(EYES)) || {}; } catch { return {}; } })();
export function eyesFor(m, list) {
  if (arguments.length > 1) { if (list) placed[m.id] = list; else delete placed[m.id]; try { localStorage.setItem(EYES, JSON.stringify(placed)); } catch {} }
  const own = Object.hasOwn(placed, m.id); m.eyes = own ? eyesOf(placed[m.id]) : m.given; m.key = own ? m.id + hash(JSON.stringify(m.eyes)) : undefined;
}
const tell = () => dispatchEvent(new Event('models'));
function merge() {
  const sig = JSON.stringify([local, shared]); if (sig === seen) return; seen = sig;
  const was = new Map(own); own.clear();
  for (const [id, raw] of [...Object.entries(shared), ...Object.entries(local)]) {
    const old = was.get(id), mark = JSON.stringify(raw);
    if (old?.mark === mark) { own.set(id, old); continue; }
    try { own.set(id, Object.assign(entry(id, clean(raw)), { mark, key: id + hash(mark) })); } catch (e) { console.warn('Skipped a model that cannot be folded:', e.message); }
  }
  tell();
}
export async function connect() {
  merge();
  let rev = ''; const home = async () => { const r = await fetch('api/models?rev=' + rev, { cache: 'no-store' }); if (r.status === 204) return shared; if (!r.ok || r.headers.get('x-crease') !== '1') throw 0; const all = await r.json(); rev = r.headers.get('x-rev') || ''; return all; };
  if ('home' in document.documentElement.dataset) try {
    shared = await home(); merge();
    const send = (id, init) => fetch('api/models/' + id, { ...init, headers: { 'x-crease': '1' } }).then(r => { if (!r.ok) throw Error('Not saved'); });
    remote = { set: (id, d) => send(id, { method: 'PUT', body: JSON.stringify(d) }), del: id => send(id, { method: 'DELETE' }) };
    setInterval(() => document.hidden || home().then(m => { shared = m; merge(); }, () => {}), 8000);
    return;
  } catch {}
  const db = await self.claude?.use?.('db').catch(() => null); if (!db) return;
  const all = db.collection('models');
  remote = { set: (id, d) => all.doc(id).set({ json: JSON.stringify(d) }), del: id => all.doc(id).delete() };
  all.onSnapshot(s => { const got = {}; for (const d of s.docs) try { got[d.id] = JSON.parse(d.data().json); } catch {} shared = got; merge(); }, () => { remote = null; });
}
const patient = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('No answer')), 8000))]);
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
// Answers 'shared', 'local' or 'none'. The local copy goes away only once the library has the model.
export async function saveModel(id, data) {
  local[id] = data; const kept = write(local);
  if (remote) try { await patient(remote.set(id, data)); shared = { ...shared, [id]: data }; delete local[id]; write(local); merge(); return 'shared'; } catch {}
  merge(); return kept ? 'local' : 'none';
}
export async function dropModel(id) {
  if (id in shared) { if (!remote) return false; try { await patient(remote.del(id)); } catch { return false; } shared = { ...shared }; delete shared[id]; }
  delete local[id]; write(local); merge(); return true;
}
export const isShared = id => id in shared;
const DRAFT = 'crease-draft';
export const draft = { get: () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } }, set: d => { try { d ? localStorage.setItem(DRAFT, JSON.stringify(d)) : localStorage.removeItem(DRAFT); } catch {} } };
