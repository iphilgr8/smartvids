// Ready-made objects for the print look. Each returns a THREE.Group that fits into radius 1.5 around its origin.
import { THREE, ink, mesh, C, rng } from './kit.js';
const lin = c => new THREE.Color(c).toArray();
const paint = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
const tube = (pts, r, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 14), m);

// apple({ left, right }): colour of each half
export function apple({ left = C.red, right = left } = {}) {
  const N = 260, M = 200, P = [], I = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.283185, p = j / M * Math.PI, top = Math.exp(-((p / .42) ** 2)), bot = Math.exp(-(((Math.PI - p) / .33) ** 2)); let q = 1.3 * (1 - .4 * top - .2 * bot) * (1 + .055 * Math.cos(p)); q *= 1 + .022 * Math.cos(5 * a + .4) * Math.sin(p / 2) ** 6 + .012 * Math.sin(2 * a + 1); P.push(q * Math.sin(p) * Math.cos(a), q * Math.cos(p) * .97, q * Math.sin(p) * Math.sin(a)); if (i < N && j < M) { const k = j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); const A = lin(left), B = lin(right); paint(geo, x => x < 0 ? A : B);
  const o = new THREE.Group(); o.add(mesh(geo, ink('#fff', { vertexColors: true, tone: .62, rough: .32 })), tube([[0, .6, 0], [.02, .9, 0], [.07, 1.18, .02], [.16, 1.4, .03]], .05, ink('#6b4a2a', { tone: .25, coat: 0, rough: .9 }))); o.rotation.set(.16, 0, -.05); return o;
}
// brain({ color, spots: '#f0381f', seed, amount }): folded brain; spots = colour of an activity pattern (same seed = same pattern)
export function brain({ color = '#f3e9dc', spots, seed = 1, amount = .5, detail = 150 } = {}) {
  const r = rng(seed * 97 + 3), ph = Array.from({ length: 12 }, () => r() * 6.28), geo = new THREE.SphereGeometry(1, detail * 2, detail), p = geo.attributes.position, f = new Float32Array(p.count), s = Math.sin;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = x * 5.2 + 1.5 * s(y * 3.1 + 1) + 1.2 * s(z * 4.3 + 2), v = y * 6 + 1.6 * s(x * 3.7 + .5) + 1.3 * s(z * 3.3), w = z * 5.4 + 1.5 * s(x * 4.1 + 3) + s(y * 3.9); const fold = Math.abs(s(u) * s(v * .9 + .7) + s(v) * s(w) * .8 + s(w * .8) * s(u * 1.1 + 1) * .7); let k = 1 - .16 * Math.exp(-((fold / .27) ** 2)) + .025 * Math.min(1, fold);
    k *= 1 - .2 * Math.exp(-((z / .06) ** 2)) * (y > -.3 ? 1 : 0); f[i] = fold; const low = y < -.35 ? 1 - .32 * (-.35 - y) : 1; p.setXYZ(i, x * k * 1.36, y * k * (y < 0 ? .86 : 1.04) * low, z * k * 1.02); }
  geo.computeVertexNormals(); const base = lin(color), hot = lin(spots ?? color); let q = 0;
  paint(geo, (x, y, z) => { const n = s(x * 3.4 + ph[0] + s(y * 3 + ph[1])) + s(y * 4.2 + ph[2] + s(x * 2.6 + ph[3])) + s(z * 3.1 + ph[4] + x) + .4 * s(x * 9 + ph[5]) * s(y * 9 + ph[6]); q++; return spots && n > 1.7 - amount * 2 ? hot : base; });
  const m = () => ink('#fff', { vertexColors: true, tone: .6, rough: .7, coat: .15 }), o = new THREE.Group(); o.add(mesh(geo, m()));
  const cb = new THREE.SphereGeometry(1, 90, 60), c = cb.attributes.position; for (let i = 0; i < c.count; i++) { const y = c.getY(i), k = 1 + .045 * s(y * 26); c.setXYZ(i, c.getX(i) * k * .5, y * k * .36, c.getZ(i) * k * .66); } cb.computeVertexNormals(); paint(cb, () => base); o.add(mesh(cb, m(), .72, -.86, 0));
  const st = new THREE.CylinderGeometry(.19, .14, .75, 30); paint(st, () => base); const sm = mesh(st, m(), .34, -1.08, -.12); sm.rotation.z = .22; o.add(sm); o.children.forEach(c => c.position.y += .12); o.rotation.set(.12, -.35, 0); return o;
}
// scanner({ color }): MRI ring with its bed
export function scanner({ color = C.edge, bore = C.ink, bed = C.yellow } = {}) {
  const o = new THREE.Group(), pr = [], R0 = .68, R1 = 1.28, d = .5, r = .16; // rounded ring profile, turned around the bore axis
  for (const [x, z, a0] of [[R1 - r, d - r, 0], [R0 + r, d - r, 1], [R0 + r, -d + r, 2], [R1 - r, -d + r, 3]]) for (let i = 0; i <= 8; i++) { const a = (a0 + i / 8) * Math.PI / 2; pr.push(new THREE.Vector2(x + r * Math.cos(a), z + r * Math.sin(a))); } pr.push(pr[0].clone());
  const ringM = mesh(new THREE.LatheGeometry(pr, 90), ink(color, { tone: .72, side: THREE.DoubleSide })); ringM.rotation.x = Math.PI / 2; const back = mesh(new THREE.CircleGeometry(.72, 60), ink(bore, { tone: .05, coat: 0 }), 0, 0, -.3);
  o.add(ringM, back, mesh(new THREE.BoxGeometry(.8, .14, 2), ink(bed, { tone: .7 }), 0, -.36, .75), mesh(new THREE.BoxGeometry(.5, .75, .7), ink(color, { tone: .6 }), 0, -.8, 1.2), mesh(new THREE.BoxGeometry(1.7, .3, .95), ink(color, { tone: .6 }), 0, -1.12, 0)); o.rotation.set(.1, -.6, 0); o.scale.setScalar(.93); return o;
}
// glass({ level: 0..1, liquid, height, r }): drinking glass, straight sides; marks: number of scale lines on the wall
export function glass({ level = .6, liquid = C.red, height = 2.5, r = .85, marks = 0 } = {}) {
  const o = new THREE.Group(), b = -height / 2, wall = ink('#ffffff', { tone: 1, opacity: .28, rough: .05, coat: 1, side: THREE.DoubleSide }), R = y => r * (.84 + .16 * (y - b) / height);
  if (level > 0) { const y1 = b + .16 + (height - .26) * level, lq = mesh(new THREE.CylinderGeometry(R(y1) - .05, R(b) - .05, y1 - b - .16, 80), ink(liquid, { tone: .66, rough: .25 }), 0, (y1 + b + .16) / 2, 0); o.add(lq); }
  const outer = mesh(new THREE.CylinderGeometry(r, r * .84, height, 90, 1, true), wall), foot = mesh(new THREE.CylinderGeometry(r * .85, r * .84, .15, 90), ink('#e9eef0', { tone: .75, rough: .1, coat: 1 }), 0, b + .07, 0), rim = mesh(new THREE.TorusGeometry(r, .03, 12, 100), ink('#ffffff', { tone: .55 }), 0, height / 2, 0); rim.rotation.x = Math.PI / 2; o.add(foot, outer, rim);
  for (let i = 1; i <= marks; i++) { const y = b + .16 + (height - .26) * i / marks, m = mesh(new THREE.TorusGeometry(R(y) + .012, .013, 8, 40, .7), ink(C.ink, { tone: 0, coat: 0 }), 0, y, 0); m.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - .35 + Math.PI); o.add(m); } return o;
}
