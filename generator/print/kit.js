// Print kit: three.js objects become halftone cut-outs (white sticker edge) on flat paper, with big type. Everything is drawn into one 2D canvas.
import * as THREE from 'three';
export { THREE };
export const FPS = 12, W = 1080, H = 1920;
export const C = { paper: '#ece7dc', ink: '#16130f', red: '#f0381f', green: '#12734a', yellow: '#f5b81c', blue: '#2447c9', edge: '#fbf9f4' };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }, eout = k => 1 - (1 - clamp(k)) ** 3;
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 2D page ----------
const cv = document.createElement('canvas'); cv.width = W; cv.height = H; document.body.append(cv);
export const g = cv.getContext('2d');
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let grain;
export const paper = (c = C.paper) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
export const field = (x, y, w, h, c) => { if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(x, y, w, h); } };
export const font = s => `700 ${s}px SG`;
// type('Is my red\nyour red?', x, y, size, { color, align: 'left' | 'center' | 'right', a: opacity, lh, track }): y = top of the first line's capitals
export function type(str, x, y, size, o = {}) {
  const { color = C.ink, align = 'left', a = 1, lh = .98, track = -.03 } = o; if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.fillStyle = color; g.font = font(size); g.textAlign = align; g.letterSpacing = track * size + 'px'; g.textBaseline = 'alphabetic';
  str.split('\n').forEach((l, i) => g.fillText(l, x, y + size * .7 + i * size * lh)); g.restore();
}
export const width = (str, size, track = -.03) => { g.save(); g.font = font(size); g.letterSpacing = track * size + 'px'; const w = g.measureText(str).width; g.restore(); return w; };
// a word that is "stamped" on: visible from t0, settles within 3 poses
export const stamp = t => ({ on: t >= 0, k: t < 0 ? 0 : 1 + .1 * (1 - clamp(t / .25)) ** 2 });
export function word(str, x, y, size, t, o = {}) { const s = stamp(t); if (!s.on) return; g.save(); g.translate(x, y + size * .35); g.scale(s.k, s.k); type(str, 0, -size * .35, size, o); g.restore(); }
// label('15 people', x, y): text on a flat strip; x, y = centre
export function label(str, x, y, o = {}) {
  const { size = 48, color = '#fff', bg = C.ink, rot = 0, t = 1, pad = .42 } = o, s = stamp(t); if (!s.on) return; const w = width(str, size, -.02) + size * pad * 2;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s.k, s.k); g.fillStyle = bg; g.fillRect(-w / 2, -size * .78, w, size * 1.56); type(str, 0, -size * .35, size, { color, align: 'center', track: -.02 }); g.restore();
}
// pen line that draws itself: pts [[x,y]…], k 0..1
export function pen(pts, k = 1, o = {}) {
  const { color = C.ink, w = 9, close } = o, P = close ? [...pts, pts[0]] : pts, d = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])); let L = d.reduce((a, b) => a + b, 0) * clamp(k); if (L <= 0) return;
  g.save(); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...P[0]);
  for (let i = 0; i < d.length && L > 0; i++) { const f = Math.min(1, L / (d[i] || 1)); g.lineTo(lerp(P[i][0], P[i + 1][0], f), lerp(P[i][1], P[i + 1][1], f)); L -= d[i]; } g.stroke(); g.restore();
}
export const ring = (x, y, rx, ry, n = 60) => Array.from({ length: n }, (_, i) => { const a = -2 + i / n * 6.6, w = 1 + .03 * Math.sin(a * 2.3 + 1); return [x + Math.cos(a) * rx * w, y + Math.sin(a) * ry * w]; });

// ---------- 3D objects ----------
// ink('#f0381f', { tone, rough, coat, opacity, vertexColors }): spot = the flat ink printed under the black dots. tone 0..1 = how light the
// object is in the black plate (.9 = few dots, .3 = nearly black). With vertexColors the geometry's "color" attribute is the spot ink.
export function ink(spot = '#ffffff', o = {}) {
  const { tone = .8, rough = .38, coat = .6, opacity = 1, vertexColors = false, side = THREE.FrontSide } = o;
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(tone, tone, tone), roughness: rough, clearcoat: coat, clearcoatRoughness: .15, transparent: opacity < 1, opacity, side, depthWrite: opacity >= 1 });
  m.userData.flat = new THREE.MeshBasicMaterial({ color: vertexColors ? '#ffffff' : spot, vertexColors, transparent: opacity < 1, opacity, side, depthWrite: opacity >= 1, toneMapped: false });
  m.userData.spot = c => m.userData.flat.color.set(c); return m;
}
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !mat.transparent; return m; };
let R3, S3, cam, key;
function init3d() {
  R3 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R3.setPixelRatio(1); R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap;
  S3 = new THREE.Scene(); cam = new THREE.PerspectiveCamera(20, 1, .1, 60);
  const e = new THREE.Scene(); e.background = new THREE.Color(.42, .42, .42);
  const box = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  box(-7, 5, 4, 3, 7, 8); box(7, 2, -1, 1.6, 8, 7); box(0, 9, 0, 6, 3, 3); S3.environment = new THREE.PMREMGenerator(R3).fromScene(e, .015).texture; S3.environmentIntensity = .8;
  key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(-4, 6, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0008; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 16 }); S3.add(key);
}
const sprites = new Map(), AN = .5;
// One printed cut-out as a canvas. The object should fit into a radius of 1.5 around its origin; that radius fills the square of `size` px.
function plate(obj, size, o) {
  const { cam: cp = [0, .9, 9.2], pitch = 8, spots = true, inkC = C.ink, edge = 18, gamma = .62 } = o, N = Math.round(size), pad = edge + 6, M = N + pad * 2;
  R3.setSize(N, N, false); cam.position.set(...cp).setLength(9.2); cam.lookAt(0, 0, 0); S3.add(obj);
  const grab = () => { const c = canvas(N, N); R3.render(S3, cam); c.getContext('2d').drawImage(R3.domElement, 0, 0); return c; };
  R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = o.ex ?? 1; const lit = grab();
  const old = []; obj.traverse(m => { if (m.isMesh && m.material.userData.flat) { old.push([m, m.material]); m.material = m.material.userData.flat; } }); R3.toneMapping = THREE.NoToneMapping; const flat = grab(); old.forEach(([m, x]) => m.material = x); S3.remove(obj);
  const out = canvas(M, M), z = out.getContext('2d');
  if (edge) { const e = canvas(M, M), y = e.getContext('2d'); for (let a = 0; a < 40; a++) { const w = edge * (.86 + .14 * Math.sin(a * 2.3)); y.drawImage(flat, pad + Math.cos(a / 40 * 6.2832) * w, pad + Math.sin(a / 40 * 6.2832) * w); } y.drawImage(flat, pad, pad); for (let i = 0; i < 3; i++) y.drawImage(e, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = C.edge; y.fillRect(0, 0, M, M); z.drawImage(e, 0, 0); }
  if (spots) z.drawImage(flat, pad + 3, pad + 2);   // spot plate sits a hair off, like a real two-colour print
  const d = lit.getContext('2d').getImageData(0, 0, N, N).data, n = Math.ceil(N / pitch * .75), ca = Math.cos(AN), sa = Math.sin(AN); z.fillStyle = inkC; z.beginPath();
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = N / 2 + (i * ca - j * sa) * pitch, y = N / 2 + (i * sa + j * ca) * pitch; if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const k = ((y | 0) * N + (x | 0)) * 4, a = d[k + 3] / 255; if (a < .12) continue; const l = Math.pow((.3 * d[k] + .59 * d[k + 1] + .11 * d[k + 2]) / 255 / a, gamma);
    const v = clamp(1.17 - l * 1.24) * Math.min(1, a * 1.2); if (v < .012) continue; const r = Math.sqrt(v) * pitch * .72; z.moveTo(pad + x + r, pad + y); z.arc(pad + x, pad + y, r, 0, 6.2832);
  } z.fill(); return out;
}
// cut(obj, { x, y, size, rot, t, key, shadow, … }): prints the object and puts it on the page, centre x, y.
// t = seconds since it was put down (it lands within 3 poses; < 0 = not there yet). key = reuse the print while the key stays the same
// (give one whenever the object itself does not change: much faster). Other options: pitch (dot spacing), edge, cam [x,y,z], ex, spots, a.
export function cut(obj, o = {}) {
  const { x = W / 2, y = 860, size = 860, rot = 0, t = 1, key: id, shadow = 1, a = 1, sx = 1 } = o, s = stamp(t); if (!s.on || a <= 0) return;
  let p = id && sprites.get(id); if (!p) { p = plate(obj, size, o); if (id) sprites.set(id, p); }
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot + (s.k - 1) * .5); g.scale(s.k * sx, s.k); if (shadow) { g.shadowColor = `rgba(0,0,0,${.38 * shadow})`; g.shadowBlur = 24 * s.k; g.shadowOffsetY = 12 + 160 * (s.k - 1); } g.drawImage(p, -p.width / 2, -p.height / 2); g.restore();
}

// ---------- the timeline ----------
const spark = (x, y, r, c, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 200; i++) { const a = i / 200 * 6.2832, R = r / (Math.abs(Math.cos(a)) ** .6 + Math.abs(Math.sin(a)) ** .6) ** (1 / .6); g.lineTo(Math.sin(a) * R, Math.cos(a) * R); } g.fill(); g.restore(); };
const END = 1.5, endCard = () => t => { paper(); field(0, 560, W / 2, 620, C.red); field(W / 2, 560, W / 2, 620, C.green); const s = stamp(t); g.save(); g.translate(W / 2, 870); g.scale(s.k, s.k); spark(0, 10, 268, C.edge); spark(0, 0, 232, C.ink); g.restore(); type('Daily Spark', 70, 1270, 150); word('One aha a day.', 74, 1440, 62, t - .3); };
// the spoken words on an ink strip, the current word in yellow
function captions(t, cues, words, y, size = 66) {
  const c = cues.find((c, i) => t >= c.t0 && t < Math.min(c.t1 + .2, cues[i + 1]?.t0 ?? 1e9)); if (!c) return; const tk = c.text.split(' '), sp = size * .27, ws = tk.map(x => width(x, size, -.02)), tw = ws.reduce((a, b) => a + b, 0) + sp * (tk.length - 1), k = Math.min(1, 940 / tw);
  let now = 0; tk.forEach((_, i) => { if (words[c.w + i] && t >= words[c.w + i].t0) now = i; }); g.save(); g.translate(W / 2, y); g.scale(k, k); g.fillStyle = C.ink; g.fillRect(-tw / 2 - 28, -size * .82, tw + 56, size * 1.64); let x = -tw / 2; tk.forEach((w, i) => { type(w, x, -size * .35, size, { color: i === now ? C.yellow : '#fff', track: -.02 }); x += ws[i] + sp; }); g.restore();
}
// film({ hook: w => { …build once…; return t => { …draw the whole page… } }, … }, { captionY }): one shot per narration line (ids of script.json).
// t = seconds since the cut; w('word', n) = when the n-th occurrence of that word is spoken, in shot time.
export async function film(shots, o = {}) {
  const get = f => fetch(f).then(r => r.json()), [lines, words, cues] = await Promise.all(['lines', 'words', 'cues'].map(f => get(`voice/${f}.json`))); document.fonts.add(await new FontFace('SG', 'url(/vendor/font.ttf)', { weight: '700' }).load()); init3d();
  grain = canvas(W, H); { const z = grain.getContext('2d'), d = z.createImageData(W, H), r = rng(5); for (let i = 0; i < W * H; i++) { const v = r(); d.data[i * 4 + 3] = v < .5 ? 0 : (v - .5) * 34; } z.putImageData(d, 0, 0); }
  const cuts = lines.filter(l => shots[l.id]).map((l, i) => ({ id: l.id, t: i ? l.t0 - .12 : 0 })), last = Math.max(...lines.map(l => l.t1)) + .4; cuts.push({ id: 'end', t: last });
  const clean = s => s.toLowerCase().replace(/[.,!?:;"]/g, ''), made = {}; window.frames_ = Math.round((last + END) * FPS); window.cuts_ = cuts;
  window.fr = i => { const t = i / FPS + 1e-6, c = cuts.filter(c => t >= c.t).pop();
    made[c.id] ??= c.id === 'end' ? endCard() : shots[c.id]((x, k = 0) => { const h = words.filter(o => o.line === c.id && clean(o.w) === clean(x))[k]; if (!h) throw new Error(`no word "${x}" in line ${c.id}`); return h.t0 - c.t; });
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; made[c.id](t - c.t); if (c.id !== 'end') captions(t, cues, words, o.captionY ?? 1455); g.drawImage(grain, 0, 0); return c.id; };
}
