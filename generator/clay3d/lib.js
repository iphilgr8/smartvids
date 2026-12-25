import * as THREE from 'three';
import { TTFLoader } from './ttf.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const eout = k => 1 - Math.pow(1 - clamp(k), 3);
export const pop = k => { k = clamp(k); return k <= 0 ? 0.0001 : 1 + 1.9 * Math.pow(k - 1, 3) + .9 * Math.pow(k - 1, 2); };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- clay surface: thumb dents + fingerprints as a tiling height map ----------
function clayTexture(n = 1024) {
  const r = rng(7), h = new Float32Array(n * n), cell = [8, 21, 60], amp = [.5, .28, .1];
  cell.forEach((c, o) => { const g = Array.from({ length: c * c }, () => r()); const s = k => k * k * (3 - 2 * k);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, a = s(u - i), b = s(v - j), G = (p, q) => g[(q % c) * c + p % c];
      h[y * n + x] += amp[o] * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } });
  for (let k = 0; k < 46; k++) { const cx = r() * n, cy = r() * n, R = 45 + r() * 50, an = r() * 6.28, el = 1.35, ca = Math.cos(an), sa = Math.sin(an), f = .75 + r() * .25, ridg = r() < .6 ? .045 : .015;
    for (let dy = -R * 1.4 | 0; dy < R * 1.4; dy++) for (let dx = -R * 1.4 | 0; dx < R * 1.4; dx++) { const u = (dx * ca + dy * sa), v = (-dx * sa + dy * ca) * el, d = Math.hypot(u, v) / R; if (d > 1) continue;
      const w = (1 - d * d) ** 2, i = ((cy + dy + n) % n | 0) * n + ((cx + dx + n) % n | 0); h[i] += w * (-.22 + ridg * Math.sin(Math.hypot(u * .9, v + R * .5) * f + 1.5 * Math.sin(u * .05))); } }
  const d = new Uint16Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = THREE.DataUtils.toHalfFloat(clamp(h[i] * .8 + .2)); d[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const U = { clay: { value: null }, boil: { value: new THREE.Vector3() } };
const cache = {};
export function clay(color, o = {}) {
  const key = color + JSON.stringify(o); if (cache[key]) return cache[key];
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? .62, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), .4), side: o.side ?? THREE.FrontSide, emissive: o.emissive ?? '#000', emissiveIntensity: o.ei ?? 1 });
  const bump = o.bump ?? 1, sc = o.scale ?? .55;
  m.onBeforeCompile = s => { s.uniforms.uClay = U.clay; s.uniforms.uBoil = U.boil; s.uniforms.uB = { value: bump }; s.uniforms.uS = { value: sc };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON; uniform vec3 uBoil; uniform float uB;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 scl = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vO = position * scl; vON = normal;
        vec3 q = vO * 5. + uBoil * 3.; float w = sin(q.x + 1.3 * q.y) * sin(q.y * 1.1 + q.z) + .6 * sin(q.z * 2.1 + q.x * 1.7 + 2.);
        transformed += normal * w * .012 * uB / scl;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vO; varying vec3 vON; uniform sampler2D uClay; uniform vec3 uBoil; uniform float uB, uS;
        float hC(vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; p = p * uS + uBoil * .13; return texture2D(uClay, p.yz).r * w.x + texture2D(uClay, p.xz).r * w.y + texture2D(uClay, p.xy).r * w.z; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = hC(vO, normalize(vON)); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 d = vec2(dFdx(h), dFdy(h)) * .085 * uB;
          vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 g = sign(det) * (d.x * r1 + d.y * r2); normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= .86 + .28 * hC(vO * .5, normalize(vON));`); };
  m.customProgramCacheKey = () => 'clay'; m.userData.c = color; return cache[key] = m;
}
export let FONT;
export async function init() { U.clay.value = clayTexture(); const l = new TTFLoader(); FONT = new Font(await l.loadAsync('font.ttf')); }
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const SPH = new THREE.SphereGeometry(1, 40, 26), SPHL = new THREE.SphereGeometry(1, 18, 12);
export function ball(r, m, x = 0, y = 0, z = 0) { const o = mesh(SPH, m, x, y, z); Array.isArray(r) ? o.scale.set(...r) : o.scale.setScalar(r); return o; }
export const box = (w, h, d, m, x, y, z, r = .06) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
export function rod(a, b, r, m, seg = 10) { const d = b.clone().sub(a), o = mesh(new THREE.CapsuleGeometry(r, d.length(), 5, seg), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; }
export function text(s, size, m, depth = .28) { const g = new TextGeometry(s, { font: FONT, size, depth: size * depth, curveSegments: 8, bevelEnabled: true, bevelThickness: size * .07, bevelSize: size * .05, bevelSegments: 4 }); g.center(); return mesh(g, m); }
// a bendy clay limb whose geometry is rebuilt for every pose
export class Limb { constructor(r, m, tip = r) { this.r = r; this.g = new THREE.Group(); this.t = mesh(new THREE.BufferGeometry(), m); this.a = ball(r, m); this.b = ball(r, m); this.g.add(this.t, this.a, this.b); }
  set(a, c, b) { const cv = new THREE.QuadraticBezierCurve3(a, c, b); this.t.geometry.dispose(); this.t.geometry = new THREE.TubeGeometry(cv, 18, this.r, 14); this.a.position.copy(a); this.b.position.copy(b); this.dir = cv.getTangent(1); return this; } }

export const C = { suit: '#ff5a3c', suit2: '#d93f2b', helmet: '#ffb02e', skin: '#f2b48c', hair: '#4a2a22', boot: '#2b3a67', cream: '#fff1dc', ink: '#1b1a2b', teal: '#20b8ad', pink: '#ff3d8b', gold: '#ffb02e', navy: '#1d2750', white: '#fffaf0', red: '#e8453c' };
export class Jumper {
  constructor(o = {}) {
    const M = c => clay(c), suit = M(o.suit ?? C.suit), skin = M(o.skin ?? C.skin), g = this.g = new THREE.Group();
    const tor = mesh(new THREE.CapsuleGeometry(.36, .42, 12, 32), suit, 0, .52, 0); tor.scale.set(1, 1, .84); g.add(tor);
    g.add(box(.1, .78, .06, M(C.navy), -.17, .56, .3, .03), box(.1, .78, .06, M(C.navy), .17, .56, .3, .03), box(.62, .11, .1, M(C.navy), 0, .36, .27, .04), ball([.07, .07, .04], M(C.gold), 0, .37, .34));
    this.head = new THREE.Group(); this.head.position.set(0, 1.16, 0); g.add(this.head); const h = this.head;
    h.add(ball([.47, .46, .45], skin, 0, .28, 0));
    const hel = mesh(new THREE.SphereGeometry(.53, 48, 24, 0, Math.PI * 2, 0, Math.PI * .5), clay(o.helmet ?? C.helmet, { side: THREE.DoubleSide }), 0, .36, -.03); hel.rotation.x = -.2; h.add(hel);
    const rim = mesh(new THREE.TorusGeometry(.525, .045, 12, 48), M(o.helmet ?? C.helmet), 0, .36, -.03); rim.rotation.x = Math.PI / 2 - .2; h.add(rim);
    const st = mesh(new THREE.TorusGeometry(.545, .05, 10, 40, Math.PI), M(C.white), 0, .36, -.03); st.rotation.set(-.2, 0, 0); st.rotation.y = Math.PI / 2; h.add(st);
    h.add(ball([.1, .12, .09], skin, -.46, .24, 0), ball([.1, .12, .09], skin, .46, .24, 0), ball([.075, .07, .08], M('#e8946f'), 0, .2, .45));
    this.eyes = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * .165, .31, .375); const w = ball([.125, .14, .085], clay('#fffdf6', { rough: .35, bump: .2 })); const p = ball([.055, .06, .04], clay('#15131f', { rough: .2, bump: .1 }), 0, 0, .07); const gl = ball(.017, new THREE.MeshBasicMaterial({ color: '#fff' }), .02, .025, .108); e.add(w, p, gl); e.p = p; e.gl = gl; h.add(e); return e; });
    this.brows = [-1, 1].map(s => { const b = mesh(new THREE.CapsuleGeometry(.024, .13, 4, 10), M(C.hair), s * .17, .5, .5); b.rotation.z = Math.PI / 2 + s * -.25; h.add(b); return b; });
    this.mo = ball([.09, .11, .04], clay('#5a1420', { bump: .3 }), 0, .03, .415); this.tongue = ball([.055, .04, .03], M('#ff7a7a'), 0, -.02, .435); h.add(this.mo, this.tongue);
    this.smile = mesh(new THREE.TorusGeometry(.13, .02, 8, 24, Math.PI * .8), M('#8c2f2a'), 0, .11, .41); this.smile.rotation.z = Math.PI * 1.1; h.add(this.smile);
    this.arms = [0, 1].map(() => new Limb(.115, suit)); this.legs = [0, 1].map(() => new Limb(.15, suit)); [...this.arms, ...this.legs].forEach(l => g.add(l.g));
    this.hands = [-1, 1].map(s => { const k = new THREE.Group(); k.add(ball([.13, .14, .1], skin, 0, .08, 0)); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(.036, .1, 4, 10), skin, (i - 1.5) * .066, .22, 0); f.rotation.z = -(i - 1.5) * .22; k.add(f); } const th = mesh(new THREE.CapsuleGeometry(.04, .08, 4, 10), skin, -s * .14, .09, .02); th.rotation.z = s * .9; k.add(th); const cuff = mesh(new THREE.TorusGeometry(.11, .04, 10, 24), M(C.navy), 0, -.02, 0); cuff.rotation.x = Math.PI / 2; k.add(cuff); g.add(k); return k; });
    this.boots = [0, 1].map(() => { const b = new THREE.Group(); b.add(ball([.175, .15, .27], M(C.boot), 0, .1, .1), box(.35, .12, .56, M(C.cream), 0, -.06, .1, .055)); g.add(b); return b; });
    // wrist display
    this.watch = new THREE.Group(); this.watch.add(box(.3, .3, .12, M(C.ink), 0, 0, 0, .05)); g.add(this.watch); this.watch.visible = o.watch ?? true;
    const sc = mesh(new THREE.PlaneGeometry(.23, .23), new THREE.MeshBasicMaterial({ color: '#ff4d3a' }), 0, 0, .085); sc.castShadow = false; this.watch.add(sc);
    this.pose({});
  }
  // arms/legs: [elbow, hand] in body space for left(-x) and right(+x)
  pose({ arms = [[-.75, .7, .1], [-.8, .2, .2], [.75, .7, .1], [.8, .2, .2]], legs = [[-.2, -.3, .1], [-.2, -.75, 0], [.2, -.3, .1], [.2, -.75, 0]], look = [0, 0], mouth = 'o', head = [0, 0, 0], brow = 0, eye = 1 }) {
    const v = a => V(...a);
    this.arms[0].set(V(-.3, .82, 0), v(arms[0]), v(arms[1])); this.arms[1].set(V(.3, .82, 0), v(arms[2]), v(arms[3]));
    this.legs[0].set(V(-.17, .16, 0), v(legs[0]), v(legs[1])); this.legs[1].set(V(.17, .16, 0), v(legs[2]), v(legs[3]));
    this.hands.forEach((h, i) => { h.position.copy(v(arms[i * 2 + 1])); h.quaternion.setFromUnitVectors(V(0, 1, 0), this.arms[i].dir); });
    this.boots.forEach((b, i) => { b.position.copy(v(legs[i * 2 + 1])); b.quaternion.setFromUnitVectors(V(0, -1, 0), this.legs[i].dir); b.translateY(-.06); });
    const wp = v(arms[3]).addScaledVector(this.arms[1].dir, -.22); this.watch.position.copy(wp).add(V(0, 0, .12)); if (this.watchUp) this.watch.quaternion.copy(this.watchUp);
    this.eyes.forEach(e => { e.p.position.set(look[0] * .05, look[1] * .055, .068); e.gl.position.set(look[0] * .05 + .02, look[1] * .055 + .025, .107); e.scale.set(eye, eye, 1); });
    this.brows.forEach((b, i) => { b.position.y = .485 + brow * .03; b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * (.25 + brow * .25); });
    this.mo.visible = this.tongue.visible = mouth !== 'smile'; this.smile.visible = mouth === 'smile'; const k = mouth === 'O' ? 1.45 : 1; this.mo.scale.set(.09 * k, .11 * k, .04); this.tongue.position.y = .03 - .05 * k; this.head.rotation.set(...head);
  }
}

// ---------- renderer: many cheap passes with moving lights = soft area shadows, sky occlusion, lens blur, AA ----------
export class Studio {
  constructor(W, H, pw = W, ph = H) { this.W = W; this.H = H; const c = this.canvas = document.createElement('canvas'); document.body.appendChild(c); const r = this.r = new THREE.WebGLRenderer({ canvas: c, antialias: false, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.one = new THREE.WebGLRenderTarget(pw, ph, o); this.sum = new THREE.WebGLRenderTarget(pw, ph, { ...o, type: THREE.FloatType, depthBuffer: false });
    this.key = new THREE.DirectionalLight('#fff', 1); this.sky = new THREE.DirectionalLight('#fff', 1); this.hem = new THREE.HemisphereLight('#fff', '#fff', .3);
    for (const l of [this.key, this.sky]) { l.castShadow = true; l.shadow.mapSize.set(1536, 1536); l.shadow.bias = -.0006; l.shadow.normalBias = .025; }
    this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.qs.add(this.q);
    const vs = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    this.add = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, w: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float w; void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(6.))*w,1.);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
    this.fin = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, s: { value: 0 }, ex: { value: 1 }, px: { value: new THREE.Vector2(1 / pw, 1 / ph) } }, vertexShader: vs, depthTest: false, fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float s, ex; uniform vec2 px;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}
      vec3 tm(vec3 x){ x*=ex; vec3 a = x*(1.+x/6.25)/(1.+x*.62); return a; }
      void main(){ vec3 c=texture2D(t,u).rgb; vec3 b=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25; c=max(c+(c-b)*.45,0.);
        c=tm(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c*=1.-.3*pow(length((u-.5)*vec2(.95,1.05))*1.25,2.6); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.35); c+=(h(gl_FragCoord.xy)-.5)*.022; gl_FragColor=vec4(c,1.);}` });
  }
  quad(m, rt, clear) { this.q.material = m; this.r.setRenderTarget(rt); this.r.autoClear = clear; this.r.render(this.qs, this.qc); this.r.autoClear = true; }
  // L: {key:[x,y,z], keyI, keyC, soft, skyC, skyI, hem, hemC, hemG, center, range, focus, lens}
  render(scene, cam, L, N, seed = 0) {
    const c = L.center ?? V(0, 0, 0), R = L.range ?? 8, r = this.r; scene.add(this.key, this.key.target, this.sky, this.sky.target, this.hem);
    for (const l of [this.key, this.sky]) { const s = l.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = .1; s.far = R * 6; s.updateProjectionMatrix(); l.target.position.copy(c); }
    this.key.color.set(L.keyC ?? '#fff0d8'); this.key.intensity = L.keyI ?? 3; this.hem.color.set(L.skyC ?? '#cfe8ff'); this.hem.groundColor.set(L.hemG ?? '#ffd9b8'); this.hem.intensity = L.hem ?? .55;
    const kd = V(...(L.key ?? [4, 8, 5])).normalize(), t1 = V(0, 1, 0).cross(kd).normalize(), t2 = kd.clone().cross(t1), soft = L.soft ?? .22;
    const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), rt = V(1, 0, 0).applyQuaternion(q0), up = V(0, 1, 0).applyQuaternion(q0), fw = V(0, 0, -1).applyQuaternion(q0), foc = L.focus ?? 6, lens = L.lens ?? .03;
    for (let i = 0; i < N; i++) { const a = i * 2.39996 + 1, e = Math.sqrt((i + .5) / N);
      this.key.position.copy(c).addScaledVector(kd.clone().addScaledVector(t1, Math.cos(a) * e * soft).addScaledVector(t2, Math.sin(a) * e * soft).normalize(), R * 3);
      const z = Math.sqrt(1 - (i + .5) / N * .84), b = i * 2.39996 * 1.7 + .5, s = Math.sqrt(1 - z * z); this.sky.position.copy(c).add(V(Math.cos(b) * s, z, Math.sin(b) * s).multiplyScalar(R * 3)); this.sky.intensity = L.skyI ?? 1.5; this.sky.color.set(L.skyC ?? '#cfe8ff');
      const la = i * 2.39996 * 2.3, lr = Math.sqrt(((i * 7) % N + .5) / N) * lens; cam.position.copy(p0).addScaledVector(rt, Math.cos(la) * lr).addScaledVector(up, Math.sin(la) * lr); cam.up.copy(up); cam.lookAt(p0.clone().addScaledVector(fw, foc)); cam.updateMatrixWorld();
      cam.setViewOffset(this.one.width, this.one.height, ((i * .618) % 1) - .5, ((i * .7549) % 1) - .5, this.one.width, this.one.height);
      r.setRenderTarget(this.one); r.render(scene, cam); this.add.uniforms.t.value = this.one.texture; this.add.uniforms.w.value = 1 / N; this.quad(this.add, this.sum, i === 0); }
    cam.position.copy(p0); cam.quaternion.copy(q0); cam.clearViewOffset(); this.fin.uniforms.t.value = this.sum.texture; this.fin.uniforms.s.value = seed % 17; this.fin.uniforms.ex.value = L.ex ?? 1; this.quad(this.fin, null, true);
  }
}

// ---------- print styles: flat colour, light and normal/depth buffers + an ink shader ----------
export function buffers(S, scene, cam, L, w, h, ss = 1) { const r = S.r, old = S.ib, mk = () => new THREE.WebGLRenderTarget(w * ss, h * ss, { type: THREE.HalfFloatType, samples: 4 }); const [A, B, D] = S.ib = old ?? [mk(), mk(), mk()]; const keep = new Map(), white = new THREE.MeshLambertMaterial({ color: '#fff' }), nd = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; varying float d; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n; varying float d; void main(){ gl_FragColor=vec4(normalize(n),d); }' });
  const bg = scene.background; scene.add(S.key, S.key.target); S.sky.removeFromParent(); S.hem.removeFromParent(); const R = L.range, c = L.center, s = S.key.shadow.camera; if (!old) { S.key.shadow.mapSize.set(4096, 4096); S.key.shadow.map?.dispose(); S.key.shadow.map = null; } s.left = s.bottom = -R; s.right = s.top = R; s.far = R * 6; s.updateProjectionMatrix(); S.key.position.copy(c).addScaledVector(V(...L.key).normalize(), R * 3); S.key.target.position.copy(c); S.key.color.set('#fff'); S.key.intensity = Math.PI;
  S.lum ??= {}; const flat = S.flat ??= {}, vc = S.vc ??= new THREE.MeshBasicMaterial({ vertexColors: true }); scene.traverse(o => { if (o.isMesh) { keep.set(o, o.material); const col = o.material.userData.c ?? '#' + o.material.color.getHexString(); o.material = o.material.vertexColors ? vc : o.material.isMeshBasicMaterial ? S.lum[o.material.uuid] ??= new THREE.MeshBasicMaterial({ color: o.material.color.clone().multiplyScalar(2) }) : flat[col] ??= new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }); } });
  r.setRenderTarget(A); r.render(scene, cam); scene.overrideMaterial = white; scene.background = new THREE.Color(1, 1, 1); r.setRenderTarget(B); r.render(scene, cam); scene.overrideMaterial = nd; scene.background = null; r.setClearColor(0, 0); r.setRenderTarget(D); r.render(scene, cam); scene.overrideMaterial = null; scene.background = bg; keep.forEach((m, o) => o.material = m); return { A: A.texture, B: B.texture, D: D.texture }; }
const NOISE = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*9.)*.08;}`;
export function printPass(S, b, body, uni = {}) { const key = body.length; S.pp ??= {}; const m = S.pp[key] ??= new THREE.ShaderMaterial({ depthTest: false, uniforms: { A: { value: b.A }, B: { value: b.B }, D: { value: b.D }, R: { value: new THREE.Vector2(S.W, S.H) }, ...uni }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u; uniform sampler2D A,B,D; uniform vec2 R; ${NOISE}
  vec3 g(vec3 c){return pow(max(c,0.),vec3(1./2.2));} float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
  float edge(vec2 p,float w){ vec2 e=w/R; vec4 c=texture2D(D,p); float o=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 q=texture2D(D,p+vec2(cos(a),sin(a))*e); float z=min(c.a,q.a); o=max(o,smoothstep(.035,.09,abs(q.a-c.a)/max(z,.5))); o=max(o,.9*smoothstep(.45,.9,length(q.xyz-c.xyz))); } return o; }
  ${body}` }); for (const k in uni) m.uniforms[k].value = uni[k].value; S.quad(m, null, true); }
