// Pictures as paper, and eyes. A picture is stored inside the model as a small square JPEG,
// so it travels with the share code. Redrawing it also drops everything hidden in the file, such as the place it was taken.
import { lum } from './themes.js';
const N = 256, MAX = 18000;                 // side in pixels, longest stored text
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const asImage = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
export async function readPicture(file) {
  const sorry = Error('This file cannot be read as a picture. Try a JPG or PNG, or a screenshot of it.');
  if (!file || file.size > 60e6) throw file ? Error('This picture is too large. Choose one below 60 MB.') : sorry;
  let img; try { img = await createImageBitmap(file); } catch {
    try { img = await asImage(await new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = no; r.readAsDataURL(file); })); } catch { throw sorry; }
  }
  const w = img.width, h = img.height, k = Math.min(w, h); if (!k) throw sorry;
  // Halve step by step: one big jump would make small pictures rough
  let c = canvas(Math.min(k, 2048)), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.width); g.drawImage(img, (w - k) / 2, (h - k) / 2, k, k, 0, 0, c.width, c.width); img.close?.();
  const shrink = n => { while (c.width > n) { const d = canvas(Math.max(n, Math.ceil(c.width / 2))); d.getContext('2d').drawImage(c, 0, 0, d.width, d.width); c = d; } };
  for (const n of [N, 208, 160, 128]) { shrink(n); for (const q of [.84, .72, .6, .48]) { const src = c.toDataURL('image/jpeg', q); if (src.length <= MAX) return src; } }
  throw sorry;
}

const ready = new Map();                    // address of the picture -> its pixels, 'wait' or 'bad'
export const loaded = src => { const r = ready.get(src); return !!r && r !== 'wait'; };
// The pixels, or null while they load. The event 'picture' tells when it is time to draw again.
export function pixels(src) {
  const r = ready.get(src); if (r) return typeof r === 'string' ? null : r;
  if (ready.size > 60) ready.delete(ready.keys().next().value);
  ready.set(src, 'wait');
  asImage(src).then(i => { if (i.width > 1024 || i.height > 1024) throw 0; const c = canvas(N); c.getContext('2d').drawImage(i, 0, 0, N, N); ready.set(src, c); }).catch(() => ready.set(src, 'bad')).then(() => dispatchEvent(new Event('picture')));
  return null;
}
// The same picture in two colours: its dark parts take the darker one
export function twoTone(src, one, two) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); let [a, b] = lum(one) < lum(two) ? [one, two] : [two, one]; const apart = lum(b) - lum(a);
  a = rgb(a); b = rgb(b); if (apart < 70) a = a.map(v => v * .4);        // two similar colours would hide the picture
  const c = canvas(N), g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, N, N), p = d.data, L = new Float32Array(N * N);
  for (let i = 0; i < L.length; i++) L[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  const s = Float32Array.from(L).sort(), lo = s[L.length * .03 | 0], hi = Math.max(lo + 12, s[L.length * .97 | 0]);
  L.forEach((v, i) => { let k = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); k = k * k * (3 - 2 * k); for (let j = 0; j < 3; j++) p[i * 4 + j] = a[j] + (b[j] - a[j]) * k; });
  g.putImageData(d, 0, 0); return c;
}
// One eye, seen from the front, up is up
export function eye(kind, ink) {
  const c = canvas(128), g = c.getContext('2d'), disc = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.lineCap = 'round'; g.lineWidth = 17; g.strokeStyle = ink;
  if (kind === 'round') { disc(64, 64, 62, '#17161c'); disc(64, 64, 55, '#ffffff'); disc(64, 68, 35, '#17161c'); disc(77, 54, 11, '#ffffff'); }
  else if (kind === 'happy') { g.beginPath(); g.arc(64, 88, 46, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
  else if (kind === 'sleepy') { g.beginPath(); g.arc(64, 40, 46, Math.PI * .08, Math.PI * .92); g.stroke(); }
  else { disc(64, 64, 58, ink); disc(84, 43, 11, ink === '#ffffff' ? '#17161c' : '#ffffff'); }
  return c;
}
