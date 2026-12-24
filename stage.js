// Draws one sheet with three.js: paper, shadow, fold line and arrow.
import * as THREE from 'three';
import { TABLE } from './folds.js';
import { room, lum } from './themes.js';
import { pixels, twoTone, eye } from './pictures.js';
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);

function pattern(kind, base) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const light = lum(base) > 200;
  const line = light ? 'rgba(70,74,92,.3)' : 'rgba(255,255,255,.36)';
  g.strokeStyle = g.fillStyle = line; g.lineWidth = 3;
  if (kind === 'waves') for (let y = 0; y <= 18; y++) for (let x = -1; x < 9; x++) {
    const X = x * 64 + (y & 1) * 32 + 32, Y = y * 32;
    g.beginPath(); g.arc(X, Y, 32, 0, 7); g.fillStyle = base; g.fill();
    for (const r of [30, 20, 10]) { g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke(); }
  }
  if (kind === 'dots') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 64 + (y & 1) * 32 + 16, y * 64 + 32, 9, 0, 7); g.fill(); }
  if (kind === 'hemp') {
    const w = 128, h = 128 * .866; g.lineWidth = 2.5;
    c.height = 512; g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = line;
    g.save(); g.scale(1, 512 / (h * 4));
    for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) {
      const X = x * w + (y & 1) * w / 2, Y = y * h, A = [X, Y + h], B = [X + w, Y + h], C = [X + w / 2, Y], D = [X + w, Y], E = [X + w * 1.5, Y + h];
      for (const T of [[A, B, C], [C, [X + w * 1.5, Y], B]]) {
        const m = [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3];
        T.forEach((p, i) => { const n = T[(i + 1) % 3]; g.beginPath(); g.moveTo(...p); g.lineTo(...n); g.moveTo(...p); g.lineTo(...m); g.stroke(); });
      }
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// Paper is never perfectly smooth: slow waves from handling it, and fine fibres. Repeats without a seam.
let grain;
function fibres() {
  if (grain) return grain;
  const N = 512, h = new Float32Array(N * N); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, soft = k => k * k * (3 - 2 * k);
  for (const [cells, amp] of [[3, 1], [7, .5], [16, .16], [90, .05], [200, .05]]) {
    const g = Float32Array.from({ length: cells * cells }, rnd), at = (x, y) => g[(y % cells) * cells + x % cells];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * cells, v = y / N * cells, i = u | 0, j = v | 0, a = soft(u - i), b = soft(v - j); h[y * N + x] += amp * mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); }
  }
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
  h.forEach((v, i) => { const k = v / 1.76 * 255; d.data.set([k, k, k, 255], i * 4); }); g.putImageData(d, 0, 0);
  // a few long fibres
  g.globalAlpha = .1; for (let i = 0; i < 260; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.3, l = 6 + rnd() * 16; g.strokeStyle = rnd() > .5 ? '#fff' : '#000'; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 3, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return grain = c;
}
const onLine = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y; if (l < 1e-12) return false; const k = ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l; return k > -1e-4 && k < 1.0001 && Math.hypot(a[0] + x * k - p[0], a[1] + y * k - p[1]) < 1e-5; };
const round = P => P.map((p, i) => [p, P[(i + 1) % P.length]]);
// What each edge of each piece is: 0 the edge of the sheet, 1 a crease from an earlier step, 2 a crease made in this step
function edges(s, i) {
  s.edges ||= []; if (s.edges[i]) return s.edges[i];
  const rim = round(s.outline), before = i ? s.steps[i - 1].faces.flatMap(f => round(f.poly)) : [];
  return s.edges[i] = s.steps[i].faces.map(f => round(f.poly).map(([a, b]) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return rim.some(e => onLine(m, ...e)) ? 0 : s.soft?.some(e => onLine(m, ...e)) ? 3 : before.some(e => onLine(m, ...e)) ? 1 : 2; }));
}
const rimOf = (s, f) => { const rim = round(s.outline); return round(f.poly).map(([a, b]) => rim.some(e => onLine([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ...e)) ? 0 : 1); };
// Rounds a flat piece off along its creases: the light runs over the bend, and the colour is worn there
function soften(f, q, kinds, fresh, wear, out) {
  const n = q.length, P = f.poly, N = new THREE.Vector3(); for (let k = 1; k < n - 1; k++) N.add(q[k].clone().sub(q[0]).cross(q[k + 1].clone().sub(q[0]))); N.normalize();
  const c = [0, 1].map(d => P.reduce((x, p) => x + p[d], 0) / n), E = round(P).map(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let m = [d[1], -d[0]], far = (c[0] - a[0]) * m[0] + (c[1] - a[1]) * m[1]; if (far > 0) m = [-m[0], -m[1]]; return { a, b, l, d, m, far: Math.abs(far), i }; });
  const w = Math.min(.017, .4 * Math.min(...E.map(e => e.far))), L = E.reduce((x, e) => e.l > x.l ? e : x), O = q[L.i], U = q[(L.i + 1) % n].clone().sub(O).normalize(), Z = N.clone().cross(U);
  { const k = E.reduce((x, e, i) => { const h = Math.abs((P[i][0] - L.a[0]) * L.m[0] + (P[i][1] - L.a[1]) * L.m[1]); return h > x[1] ? [i, h] : x; }, [0, 0])[0]; if (q[k].clone().sub(O).dot(Z) < 0) Z.negate(); }
  const lift = ([x, y]) => O.clone().addScaledVector(U, (x - L.a[0]) * L.d[0] + (y - L.a[1]) * L.d[1]).addScaledVector(Z, -((x - L.a[0]) * L.m[0] + (y - L.a[1]) * L.m[1]));
  const by = i => kinds[i] === 0 || kinds[i] === 3 ? 0 : w, inner = P.map((p, i) => {
    const e = E[(i + n - 1) % n], g = E[i], de = by((i + n - 1) % n), dg = by(i), x = e.d[0] * g.d[1] - e.d[1] * g.d[0];
    if (Math.abs(x) < .02) return [p[0] - g.m[0] * dg, p[1] - g.m[1] * dg];
    // the point that keeps its distance to both edges
    const u = e.m, v = g.m, det = u[0] * v[1] - u[1] * v[0], r = [-(de * v[1] - dg * u[1]) / det, -(u[0] * dg - v[0] * de) / det], far = Math.hypot(...r), cap = Math.min(1, w * 6 / (far || 1)); return [p[0] + r[0] * cap, p[1] + r[1] * cap];
  });
  const put = (p, v, m, t) => { out.pos.push(v.x, v.y, v.z); out.uv.push(p[0] * .8, p[1] * .8); out.nor.push(m.x, m.y, m.z); out.col.push(t, t, t); };
  const I = inner.map(lift); for (let k = 1; k < n - 1; k++) for (const j of [0, k, k + 1]) put(inner[j], I[j], N, 1);
  E.forEach((e, i) => {
    if (!by(i)) return;
    const j = (i + 1) % n, s = kinds[i] === 2 ? fresh : 1, m = N.clone().addScaledVector(U, (e.m[0] * L.d[0] + e.m[1] * L.d[1]) * .7 * s).addScaledVector(Z, -(e.m[0] * L.m[0] + e.m[1] * L.m[1]) * .7 * s).normalize(), t = 1 + (wear - 1) * s;
    for (const [p, v, k] of [[P[i], q[i], 1], [P[j], q[j], 1], [inner[j], I[j], 0], [P[i], q[i], 1], [inner[j], I[j], 0], [inner[i], I[i], 0]]) put(p, v, k ? m : N, k ? t : 1);
  });
}
const sheets = new Map();
export const sheetOf = m => sheets.get(m.id) || (sheets.set(m.id, m.make()), sheets.get(m.id));
export const forget = id => sheets.delete(id);

// A dark studio with a few soft lights: what the satin paper reflects
function studio(r, back) {
  const s = new THREE.Scene(), box = (w, h, x, y, z, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * 1.02), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(back, back, back * 1.06);
  for (const [x, v] of [[-5, 1.5], [-2.2, 3.2], [.4, 1.1], [2.6, 2.6], [5.2, .9]]) box(1.3, 9, x, 6.5, 0, v);
  box(1.6, 8, -7, 1.5, 3, 3.4); box(1, 8, -7, 1.5, -2, 1.6); box(1.6, 7, 7, 1, -1, 2); box(7, 1, 0, 2.4, 8, 2.6); box(7, .8, 0, -.6, 8, .9); box(6, 1.6, 0, -7, 0, .7); box(5, 2, 1, 2, -8, 1.5);
  const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}
export class Stage {
  // Opens a flat pocket: front and back layers bend into two arcs that meet at the side edges.
  // Arc length stays equal to the flat width, so the paper is bent and not stretched sideways.
  bulge(faces, open, k) {
    const put = (v, sign) => {
      const w = Math.max(.001, open.width(v.y)), th = open.angle(v.y) * k;
      v.n = new THREE.Vector3(0, 0, sign); if (th < .001) return v;
      const r = w / th, x = Math.min(w, Math.abs(v.x)), over = Math.abs(v.x) - x;
      const o = new THREE.Vector3(Math.sign(v.x) * (r * Math.sin(x / r) + over), v.y, v.z + sign * r * (Math.cos(x / r) - Math.cos(th)));
      o.n = over > .001 ? v.n : new THREE.Vector3(Math.sign(v.x) * Math.sin(x / r), 0, sign * Math.cos(x / r));
      return o;
    };
    const out = [], N = 14;
    for (const f of faces) {
      const sign = f.layer >= 1 ? 1 : -1, rim = [];
      f.pts.forEach((a, i) => { const b = f.pts[(i + 1) % f.pts.length]; for (let j = 0; j < N; j++) rim.push(put(a.clone().lerp(b, j / N), sign)); });
      for (let i = 1; i < f.pts.length - 1; i++) {
        const P = [f.pts[0], f.pts[i], f.pts[i + 1]], U = [f.poly[0], f.poly[i], f.poly[i + 1]];
        const at = (a, b) => { const c = N - a - b, q = P[0].clone().multiplyScalar(c / N).addScaledVector(P[1], a / N).addScaledVector(P[2], b / N); return [put(q, sign), [0, 1].map(d => (U[0][d] * c + U[1][d] * a + U[2][d] * b) / N)]; };
        for (let a = 0; a < N; a++) for (let b = 0; a + b < N; b++) {
          const T = [[at(a, b), at(a + 1, b), at(a, b + 1)]];
          if (a + b < N - 1) T.push([at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)]);
          for (const t of T) out.push({ pts: t.map(q => q[0]), poly: t.map(q => q[1]), rim: [] });
        }
      }
      out.at(-1).rim = rim;
    }
    return out;
  }
  constructor(canvas, w, h, dpr = Math.min(2, devicePixelRatio || 1)) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 40);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8d8f99', .75));
    const s = this.sun = new THREE.DirectionalLight('#fff7ec', 1.35);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 5; s.shadow.bias = -.0004; s.shadow.normalBias = .006;
    Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .1, far: 12 });
    this.lamp = new THREE.DirectionalLight('#eef2ff', .35);   // follows the camera, so the underside is never dark
    this.scene.add(s, s.target, this.lamp, this.lamp.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .55, color: '#000' }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.geo = new THREE.BufferGeometry();
    const bump = new THREE.CanvasTexture(fibres()); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.anisotropy = 4;
    const o = { vertexColors: true, bumpMap: bump, bumpScale: 1, roughness: .9, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    this.front = new THREE.MeshStandardMaterial({ ...o, side: THREE.FrontSide, shadowSide: THREE.DoubleSide });
    this.back = new THREE.MeshStandardMaterial({ ...o, side: THREE.BackSide, shadowSide: THREE.DoubleSide });
    this.meshes = [this.front, this.back].map(m => { const k = new THREE.Mesh(this.geo, m); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; return k; });
    this.edge = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, vertexColors: true }));
    this.edge.frustumCulled = false; this.edge.castShadow = true;      // closes the hairline of light between two pieces
    this.extra = new THREE.Group();
    this.scene.add(this.floor, ...this.meshes, this.edge, this.extra);
    this.yaw = 0; this.pitch = 0; this.zoom = 1; this.dpr = dpr; this.prints = new Map();
    this.dress(); this.size(w, h);
  }
  // The room of the current theme: how bright the walls are, which the paper reflects, and how dark the shadow is
  dress() { const t = room(); this.scene.environment?.dispose(); this.scene.environment = studio(this.r, t.back); this.floor.material.opacity = t.floor; this.r.toneMappingExposure = t.light; }
  size(w, h) { this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; }
  model(m, sheet = sheetOf(m)) {
    this.m = m; this.s = sheet; this.zoom = 1;
    const k = 'now'; this.tex = { now: this.print(m) };
    this.front.map = this.back.map = null;
    // step 1 starts with the plain side up, so the printed side is the back face
    const printed = m.whiteFirst === false ? this.front : this.back, plain = printed === this.back ? this.front : this.back;
    printed.map = this.tex[k]; printed.color.set('#fff'); plain.color.set(m.back || '#fff');
    if (!this.s.steps.length) { this.front.map = this.back.map = this.tex[k]; this.front.color.set('#fff'); this.back.color.set('#fff'); }
    for (const k of [this.front, this.back]) { k.metalness = m.shine ? Math.min(1, m.shine + .15) : 0; k.roughness = m.shine ? .3 : .85; k.envMapIntensity = m.shine ? 1.05 : .4; }
    this.front.needsUpdate = this.back.needsUpdate = true;
    // Worn creases show the white core on dark paper and look a little dirty on light paper
    this.wear = lum(m.paper || '#ffffff') > 165 ? .86 : 1.32;
  }
  // The printed paper of a model. Keeps the last ones, because drawing them takes a moment.
  print(m) {
    const im = m.image, px = im && pixels(im.src), key = px ? [im.src, im.n, im.turn, im.mirror, m.whiteFirst, this.s.outline, im.two && m.paper + m.back].join('|') : m.paper + m.pattern;
    let t = this.prints.get(key); this.prints.delete(key);
    if (!t) if (px) {
      t = new THREE.CanvasTexture(im.two ? twoTone(px, m.paper, m.back) : px); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = im.mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
      // The picture fills the square around the sheet. The printed side is seen from behind, so left and right change places.
      const e = Math.max(...this.s.outline.flat().map(Math.abs)), k = im.n / (2 * e * .8), c = .5;
      const h = m.whiteFirst === false ? k : -k, [co, si] = [[1, 0], [0, 1], [-1, 0], [0, -1]][im.turn || 0];
      t.matrixAutoUpdate = false; t.matrix.set(co * h, -si * k, c, si * h, co * k, c, 0, 0, 1);
    } else t = pattern(m.pattern || 'plain', m.paper || '#fff');
    this.prints.set(key, t);
    if (this.prints.size > 24) { const [old, x] = this.prints.entries().next().value; x.dispose(); this.prints.delete(old); }
    return t;
  }
  // Eyes that people placed: a point of the paper and which of its sides
  eyes(list, faces, Q) {
    this.lids ||= new Map(); const m = this.m, up = new THREE.Vector3(0, 1, 0);
    for (const { p, side, r, kind } of list) {
      const at = this.spot(p, side, faces, Q); if (!at) continue;
      const printed = (side === 1) === (m.whiteFirst === false), ink = lum((printed ? m.paper : m.back) || '#ffffff') < 80 && !(printed && m.image) ? '#ffffff' : '#17161c', key = kind + ink;
      if (!this.lids.has(key)) { const t = new THREE.CanvasTexture(eye(kind, ink)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.lids.set(key, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); }
      const y = (Math.abs(at.n.y) > .96 ? new THREE.Vector3(0, 0, -1) : up).clone(); y.addScaledVector(at.n, -y.dot(at.n)).normalize();
      const e = new THREE.Mesh(this.lid ||= new THREE.PlaneGeometry(2, 2), this.lids.get(key)); e.scale.setScalar(r); e.applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(at.n), y, at.n))); e.position.copy(at.v).addScaledVector(at.n, .0014); this.extra.add(e);
    }
  }
  // Where a point of the paper is in the drawing, and which way that side looks
  spot([x, y], side, faces = this.drawn.faces, Q = this.drawn.Q) {
    for (const f of faces) for (let k = 1; k < f.poly.length - 1; k++) {
      const [a, b, c] = [f.poly[0], f.poly[k], f.poly[k + 1]], d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-9) continue;
      const v = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d; if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
      const [A, B, C] = [f.pts[0], f.pts[k], f.pts[k + 1]].map(q => q.clone().applyMatrix4(Q)), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize().multiplyScalar(side);
      return { v: A.clone().addScaledVector(B.clone().sub(A), v).addScaledVector(C.clone().sub(A), w), n };
    }
    return null;
  }
  // First paper along a ray: { p: point of the paper, side, far }
  shoot(o, d, near = 0) {
    const { faces, Q } = this.drawn, back = Q.clone().invert(), ray = new THREE.Ray(o.clone().applyMatrix4(back), d.clone().transformDirection(back)), hit = new THREE.Vector3(); let best = null;
    for (const f of faces) for (let k = 1; k < f.pts.length - 1; k++) {
      const [A, B, C] = [f.pts[0], f.pts[k], f.pts[k + 1]]; if (!ray.intersectTriangle(A, B, C, false, hit)) continue;
      const far = hit.distanceTo(ray.origin); if (far <= near || (best && far >= best.far)) continue;
      const w = THREE.Triangle.getBarycoord(hit, A, B, C, new THREE.Vector3()); if (!w) continue;
      const P = [f.poly[0], f.poly[k], f.poly[k + 1]], n = B.clone().sub(A).cross(C.clone().sub(A));
      best = { far, side: n.dot(ray.direction) < 0 ? 1 : -1, p: [0, 1].map(i => P[0][i] * w.x + P[1][i] * w.y + P[2][i] * w.z) };
    }
    return best;
  }
  pick(px, py) { const o = this.cam.position; return this.shoot(o, new THREE.Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(this.cam).sub(o).normalize()); }
  // The matching place on the other half of the model. Paper is folded in mirror images: a reflection of the sheet
  // that leaves the finished shape as it is shows the partner. A place that looks the same way comes first (two eyes
  // in a face), then one on the far side (an animal seen from the side).
  twin({ p, side }) {
    const me = this.spot(p, side); if (!me) return null; let best = null;
    const mirrors = [([x, y]) => [-x, y], ([x, y]) => [x, -y], ([x, y]) => [y, x], ([x, y]) => [-y, -x]], mids = this.drawn.faces.map(f => [0, 1].map(d => f.poly.reduce((a, q) => a + q[d], 0) / f.poly.length)), step = Math.max(1, Math.ceil(mids.length / 140)), some = [...this.s.outline, ...mids.filter((_, i) => i % step === 0)], home = some.map(q => this.spot(q, 1)?.v);
    for (const [k, m] of [...mirrors, q => q].entries()) {
      let s = k === 4 ? -side : side, q = m(p); const at = this.spot(q, s); if (!at) continue; const far = at.v.distanceTo(me.v), same = at.n.dot(me.n);
      if (far < .02 && same > .5) continue;
      const over = this.shoot(at.v, at.n, .0008);
      if (over && over.far < .4) {
        // Only a few layers of the same stack lie on top: the eye goes on the outermost one
        if (over.far > .03) continue; const top = at.v.clone().addScaledVector(at.n, .035), clear = this.shoot(top, at.n), o = !(clear && clear.far < .37) && this.shoot(top, at.n.clone().negate()); if (!o) continue; q = o.p; s = o.side;
      }
      if (k < 4) { const to = some.map(x => this.spot(m(x), 1)?.v); if (to.some(v => !v) || some.some((_, i) => some.some((_, j) => j < i && Math.abs(home[i].distanceTo(home[j]) - to[i].distanceTo(to[j])) > .07))) continue; }
      const rank = (same > .3 ? 0 : 10) + far; if (!best || rank < best.rank) best = { p: q, side: s, rank };
    }
    return best;
  }
  viewAt(i) { for (let k = i; k >= 0; k--) if (this.s.steps[k]?.view) return this.s.steps[k].view; return TABLE; }
  // p: progress over all steps, e.g. 2.4 = step 3, 40% done
  draw(p = 0, { marks = false, fit = 1, lift = 0, spin = 0, still } = {}) {
    const n = this.s.steps.length; let faces, view;
    if (still) { faces = still.faces; view = still.view; marks = false; p = 0; }
    else if (n) {
      const i = Math.min(n - 1, Math.floor(p)), t = Math.min(1, p - i);
      faces = this.s.at(i, t);
      const a = this.viewAt(i - 1), b = this.viewAt(i), k = ease(Math.min(1, t / .8));
      view = { rx: mix(a.rx, b.rx, k), rz: mix(a.rz || 0, b.rz || 0, k), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k) };
      if (this.s.steps[i].open) faces = this.bulge(faces, this.s.steps[i].open, ease(t));
      this.i = i; this.t = t;
    } else { faces = this.s.still; view = this.s.view; }
    const Q = new THREE.Matrix4().makeRotationX(view.rx * Math.PI / 180).multiply(new THREE.Matrix4().makeRotationZ((view.rz || 0) * Math.PI / 180));
    const pos = [], uv = [], nor = [], col = [], out = { pos, uv, nor, col }, lines = [], box = new THREE.Box3();
    const kinds = !still && n ? edges(this.s, this.i) : null, tint = []; let index = -1;
    for (const f of faces) {
      index++; const q = f.pts.map(v => v.clone().applyMatrix4(Q)), N = f.pts[0].n && q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); q.forEach(v => box.expandByPoint(v));
      const flat = !f.pts[0].n && round(f.poly).every(([a, b], k) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - q[k].distanceTo(q[(k + 1) % q.length])) < 1e-4), kind = !flat ? null : still ? rimOf(this.s, f) : kinds[index];
      if (flat) soften(f, q, kind, Math.min(1, this.t * 2), this.wear, out);
      else { const M = N || q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); for (let k = 1; k < q.length - 1; k++) for (const j of [0, k, k + 1]) { pos.push(q[j].x, q[j].y, q[j].z); uv.push(f.poly[j][0] * .8, f.poly[j][1] * .8); col.push(1, 1, 1); const m = N ? f.pts[j].n.clone().transformDirection(Q) : M; if (N && m.dot(N) < 0) m.negate(); nor.push(m.x, m.y, m.z); } }
      (f.rim ? f.rim.map(v => v.clone().applyMatrix4(Q)) : q).forEach((v, k, e) => { const w = e[(k + 1) % e.length], a = !kind || !kind[k] ? .42 : kind[k] === 3 ? 0 : kind[k] === 2 ? .2 * Math.min(1, this.t * 2) : .2; lines.push(v.x, v.y, v.z, w.x, w.y, w.z); tint.push(.04, .04, .05, a, .04, .04, .05, a); });
    }
    const set = (g, name, arr, c) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, c));
    this.geo.dispose(); set(this.geo, 'position', pos, 3); set(this.geo, 'uv', uv, 2); set(this.geo, 'normal', nor, 3); set(this.geo, 'color', col, 3);
    this.edge.geometry.dispose(); set(this.edge.geometry, 'position', lines, 3); set(this.edge.geometry, 'color', tint, 4);
    this.extra.clear(); this.drawn = { faces, Q };
    if (marks && n) for (const m of this.s.steps[this.i].marks) if (this.t <= m.t0 + .02 || (this.t < m.t1 && this.t > m.t0)) { this.mark(m, Q, this.t <= m.t0 + .02); break; }
    if (this.s.face && n && p >= n - .001) {
      const top = 0.03;
      this.s.face.forEach(([x, y, r], i) => {
        if (this.m.eyes && i < 2) return;            // own eyes take the place of the drawn ones, the nose stays
        const e = new THREE.Mesh(new THREE.CircleGeometry(r, i === 2 ? 3 : 28), new THREE.MeshBasicMaterial({ color: this.m.id === 'cat' ? '#f3f2ef' : '#0b0b0d', side: THREE.DoubleSide }));
        e.position.set(x, y, top); if (i === 2) e.rotation.z = -Math.PI / 2;
        const g = new THREE.Group(); g.add(e); g.applyMatrix4(Q); this.extra.add(g);
      });
    }
    if (this.m.eyes && !still && p >= n - .001) this.eyes(this.m.eyes, faces, Q);
    if (this.s.dots && !this.m.eyes && p >= n - .001) for (const d of this.s.dots) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(d.r, 28), new THREE.MeshBasicMaterial({ color: this.m.eye || '#0b0b0d' }));
      e.position.copy(d.p.clone().applyMatrix4(Q)); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.n.clone().transformDirection(Q)); this.extra.add(e);
    }
    const c = box.getCenter(new THREE.Vector3()), R = Math.max(.5, box.getSize(new THREE.Vector3()).length() / 2);
    this.floor.position.y = box.min.y - .004;
    this.sun.position.set(c.x - 1.9, box.min.y + 5, c.z + 2.2); this.sun.target.position.copy(c);
    this.view = view;
    this.pitch = Math.min(88 - view.pitch, Math.max(-88 - view.pitch, this.pitch));
    const yaw = (view.yaw + this.yaw + spin) * Math.PI / 180, pit = (view.pitch + this.pitch) * Math.PI / 180;
    const half = Math.tan(this.cam.fov * Math.PI / 360) * Math.min(1, this.cam.aspect), D = R / half * 1.02 / fit / this.zoom;
    this.cam.position.set(c.x + Math.sin(yaw) * Math.cos(pit) * D, c.y + Math.sin(pit) * D, c.z + Math.cos(yaw) * Math.cos(pit) * D);
    this.cam.up.set(0, 1, 0); this.cam.lookAt(c);
    this.lamp.position.copy(this.cam.position); this.lamp.target.position.copy(c);
    this.cam.setViewOffset(this.w, this.h, 0, lift * this.h, this.w, this.h);
    this.r.render(this.scene, this.cam);
  }
  // Paper position (flat, x right, y up) to canvas pixels and back; needs a drawing with the table view
  toScreen(x, y) { const v = new THREE.Vector3(x, 0, -y).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  toPaper(px, py) {
    const o = this.cam.position, d = new THREE.Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(this.cam).sub(o), k = -o.y / d.y;
    return [o.x + d.x * k, -(o.z + d.z * k)];
  }
  mark(m, Q, arrow) {
    const col = m.kind === 'valley' ? '#1769ff' : '#e0218a', mat = new THREE.MeshBasicMaterial({ color: col, depthTest: false, toneMapped: false }), halo = new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, toneMapped: false });
    const put = (g, z = 3, w = mat) => { const k = new THREE.Mesh(g, w); k.renderOrder = z; this.extra.add(k); return k; };
    const A = m.a.clone().applyMatrix4(Q), B = m.b.clone().applyMatrix4(Q), len = A.distanceTo(B), dir = B.clone().sub(A).normalize();
    put(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, .017, 6), 2, halo);
    const parts = m.kind === 'valley' ? [[.06, .035]] : [[.09, .03], [.014, .03]];
    for (let x = 0, i = 0; x < len; i++) {
      const [on, off] = parts[i % parts.length], e = Math.min(len, x + on);
      put(new THREE.TubeGeometry(new THREE.LineCurve3(A.clone().addScaledVector(dir, x), A.clone().addScaledVector(dir, e)), 1, .0085, 6)); x += on + off;
    }
    if (!arrow || !m.from) return;
    const up = new THREE.Vector3(0, 0, (m.over || m.kind) === 'valley' ? 1 : -1), f = m.from, g = m.to, gap = f.distanceTo(g);
    const mid = f.clone().add(g).multiplyScalar(.5).addScaledVector(up, gap * .62);
    const curve = new THREE.QuadraticBezierCurve3(f.clone().applyMatrix4(Q), mid.applyMatrix4(Q), g.clone().applyMatrix4(Q));
    const cut = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => curve.getPoint(.05 + i / 23 * .8)));
    put(new THREE.TubeGeometry(cut, 40, .021, 8), 3, halo); put(new THREE.TubeGeometry(cut, 40, .012, 8), 4);
    const cone = put(new THREE.ConeGeometry(.045, .11, 16), 4), end = curve.getPoint(.9), tan = curve.getTangent(.88);
    cone.position.copy(end); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
  }
  // Turn with one finger, zoom with two (or Ctrl + wheel). The paper keeps turning a little after a flick.
  drag(el, redraw, touched = () => {}) {
    const fingers = new Map(); let gap = 0, vx = 0, vy = 0, raf, zoomed;
    const turn = (x, y) => { this.yaw -= x * .5; this.pitch += y * .4; redraw(); };
    const zoom = k => { this.zoom = Math.min(3, Math.max(.7, this.zoom * k)); redraw(); };
    const spread = () => { const [a, b] = fingers.values(); return Math.hypot(a.x - b.x, a.y - b.y); };
    this.halt = () => { cancelAnimationFrame(raf); };
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { if (this.locked) return; this.halt(); touched(); vx = vy = 0; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch {} zoomed = fingers.size > 1; if (zoomed) gap = spread(); });
    el.addEventListener('pointermove', e => {
      const p = fingers.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (fingers.size > 1) { const g = spread(); if (gap) zoom(g / gap); gap = g; } else { vx = vx * .5 + dx * .5; vy = vy * .5 + dy * .5; turn(dx, dy); }
    });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => {
      if (!fingers.delete(e.pointerId) || fingers.size || zoomed || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const glide = () => { vx *= .94; vy *= .9; if (Math.hypot(vx, vy) > .15) { turn(vx, vy); raf = requestAnimationFrame(glide); } }; glide();
    });
    el.addEventListener('wheel', e => { if (this.locked || (!e.ctrlKey && !this.freeWheel)) return; e.preventDefault(); touched(); zoom(Math.exp(-e.deltaY * .002)); }, { passive: false });
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, -25], ArrowDown: [0, 25] }[e.key];
      if (this.locked) return;
      if (d) { touched(); turn(...d); } else if (e.key === '+') zoom(1.2); else if (e.key === '-') zoom(1 / 1.2); else return;
      e.preventDefault();
    });
  }
}
