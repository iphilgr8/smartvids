// Film-look renderer for the figure films (three.js): every frame is the average of N cheap passes in which lights, lens and pixel grid move a little.
// That gives real soft shadows, ambient occlusion from a sampled sky, depth of field, glossy planar reflection and volumetric light without extra tricks.
import * as THREE from 'three';
export { THREE };
export const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); }, seg = (t, a, b) => ease((t - a) / (b - a));
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.13+7.)*.28+vn(p*4.4+3.)*.17;}
float caust(vec2 u,float t){vec2 p=mod(u*6.2832,6.2832)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float s=t*(1.-3.5/float(n+1));i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}`;
// values shared by all materials
export const U = { time: { value: 0 }, caustic: { value: 0 }, rimC: { value: new THREE.Color('#9fc4ff') }, rimI: { value: 1 }, keyRange: { value: 40 }, seed: { value: 0 } };

// mat(color, o): one material for everything. o.rough, o.rv (roughness map strength), o.bump + o.bs (normal map strength and scale), o.coat, o.metal,
// o.sheen, o.sss (colour that light takes on inside), o.sd (how deep light travels), o.rim (fresnel rim light), o.em (emissive colour), o.ei, o.vc (vertex colours),
// o.vein (second colour in the noise), o.heart ([x,y,z], colour, strength: a light inside the body). All of them can be changed later through m.userData.u.
export function mat(color, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? .5, metalness: o.metal ?? 0, clearcoat: o.coat ?? 0, clearcoatRoughness: o.cr ?? .12, sheen: o.sheen ?? 0, sheenRoughness: .45, sheenColor: o.sheenC ?? '#ffffff', emissive: o.em ?? '#000', emissiveIntensity: o.ei ?? 1, vertexColors: !!o.vc, side: o.side ?? THREE.FrontSide });
  if (o.coat === undefined) m.clearcoat = 0; const u = m.userData.u = { uBump: { value: o.bump ?? .3 }, uBs: { value: o.bs ?? 5 }, uRv: { value: o.rv ?? .25 }, uSss: { value: new THREE.Color(o.sss ?? '#000') }, uSd: { value: o.sd ?? .5 }, uRim: { value: o.rim ?? .5 }, uVein: { value: new THREE.Color(o.vein ?? color) }, uVk: { value: o.vk ?? (o.vein ? 1 : 0) }, uHp: { value: V(...(o.heart?.[0] ?? [0, 0, 0])) }, uHc: { value: new THREE.Color(o.heart?.[1] ?? '#000') }, uHk: { value: o.heart?.[2] ?? 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uT: U.time, uCa: U.caustic, uRc: U.rimC, uRi: U.rimI, uKr: U.keyRange });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz)); vW=(modelMatrix*vec4(position,1.)).xyz;');
    if (o.strand) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vW; uniform float uBump,uBs,uRv,uSd,uRim,uT,uCa,uRi,uKr,uVk,uHk; uniform vec3 uSss,uVein,uRc,uHp,uHc;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat nz=fbm(vO*uBs), nl=fbm(vO*uBs*.23+11.); diffuseColor.rgb=mix(diffuseColor.rgb,uVein,uVk*smoothstep(.42,.72,nl)); diffuseColor.rgb*=.86+.28*nz;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(nl-.5)*uRv*1.6+(nz-.5)*uRv,.05,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float h=nz*.75+vn(vO*uBs*3.7)*.25; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float fw=length(fwidth(vO*uBs)); vec2 d=vec2(dFdx(h),dFdy(h))*uBump*1.2/uBs*(1.-smoothstep(.25,.9,fw)); vec3 r1=cross(py,normal),r2=cross(normal,px); float det=dot(px,r1); normal=normalize(abs(det)*normal-sign(det)*(d.x*r1+d.y*r2)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 v=normalize(vViewPosition); float ndv=clamp(dot(normal,v),0.,1.);
        #if NUM_DIR_LIGHT_SHADOWS > 0
        vec3 L=directionalLights[0].direction, sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w; float zd=texture2D(directionalShadowMap[0],sc.xy).r, th=max(0.,sc.z-zd)*uKr, nl0=dot(normal,L), lit=step(sc.z-.0012,zd);
        vec3 tr=exp(-th/(uSd*(.25+uSss)+1e-3)); float back=.35+.65*pow(clamp(dot(v,-normalize(L+normal*.35)),0.,1.),2.);     // light that comes through the body
        reflectedLight.directDiffuse+=directionalLights[0].color*uSss*(tr*back*.55+lit*smoothstep(-.55,.25,nl0)*(1.-smoothstep(.0,.5,nl0))*.32)*.3183;
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*lit*max(nl0,0.)*uCa*caust(vW.xz*.16+vW.y*.09,uT*.55+3.)*1.1;
        #endif
        float f=pow(1.-ndv,3.2); reflectedLight.indirectSpecular+=uRc*uRi*uRim*f*(.35+.65*smoothstep(-.5,.7,dot(inverseTransformDirection(normal,viewMatrix),normalize(vec3(.35,.7,-.75)))));
        totalEmissiveRadiance+=uHc*uHk*exp(-pow(distance(vO,uHp)*1.55,1.5))*(.25+.75*ndv); }`); };
  m.customProgramCacheKey = () => 'fig' + (o.vc ? 'v' : ''); return m;
}
// clear glass without a second render: soft boxes and a coloured rim are computed, the inside stays visible
export function glass(tint = '#bfe6ff', k = 1) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c: { value: new THREE.Color(tint) }, k: { value: k }, g: { value: new THREE.Color('#ffa050') }, gk: { value: 0 } },
    vertexShader: 'varying vec3 n,w,o;void main(){o=position;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 n,w,o;uniform vec3 c,g;uniform float k,gk;${NOISE}
      float box(vec3 r,vec3 d,vec3 u,vec2 s){float z=dot(r,d);if(z<=0.)return 0.;vec3 x=normalize(cross(u,d)),y=cross(d,x);vec2 p=abs(vec2(dot(r,x),dot(r,y))/z);return smoothstep(s.x*1.12,s.x*.9,p.x)*smoothstep(s.y*1.12,s.y*.9,p.y);}
      void main(){vec3 v=normalize(cameraPosition-w),N=normalize(n);float s=gl_FrontFacing?1.:-1.;N*=s;N=normalize(N+(vn(o*3.)-.5)*.03);float d=clamp(dot(N,v),0.,1.),f=.04+.96*pow(1.-d,5.);vec3 r=reflect(-v,N);
        float b=box(r,normalize(vec3(-.75,.55,.65)),vec3(0,1,0),vec2(.26,.5))*6.+box(r,normalize(vec3(.95,.25,.3)),vec3(0,1,0),vec2(.1,.8))*4.+box(r,normalize(vec3(.1,1.,.2)),vec3(0,0,1),vec2(.6,.25))*3.;
        if(s<0.)b*=.35; vec3 col=(b*(f+.035)+pow(1.-d,3.)*.55)*c*k+g*gk*pow(1.-d,2.)*.5; gl_FragColor=vec4(col,clamp(pow(1.-d,3.5)*.55,0.,1.)); }` });
}
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const ball = (r, m, x = 0, y = 0, z = 0, d = 48) => { const o = mesh(new THREE.SphereGeometry(1, d, d * .7 | 0), m, x, y, z); Array.isArray(r) ? o.scale.set(...r) : o.scale.setScalar(r); return o; };

// ---------- signed distance shapes -> smooth mesh (surface nets) ----------
export const sd = {
  smin: (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); },
  ell: (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; },
  cap: (x, y, z, a, b, ra, rb = ra) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h); },
};
export function solid(f, lo, hi, st) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / st) + 1), [X, Y, Z] = n, g = new Float32Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k), P = [], ix = new Int32Array(X * Y * Z).fill(-1), I = [];
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) g[id(i, j, k)] = f(lo[0] + i * st, lo[1] + j * st, lo[2] + k * st);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const c = [0, 1, 2, 3, 4, 5, 6, 7].map(q => g[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let m = 0, p = [0, 0, 0]; if (c.every(v => v > 0) || c.every(v => v <= 0)) continue; for (const [a, b] of E) if (c[a] > 0 !== c[b] > 0) { const t = c[a] / (c[a] - c[b]); m++; for (let q = 0; q < 3; q++) p[q] += lerp(a >> q & 1, b >> q & 1, t); } ix[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + p[0] / m) * st, lo[1] + (j + p[1] / m) * st, lo[2] + (k + p[2] / m) * st); }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = g[id(i, j, k)] <= 0; for (const [d, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = g[id(i + d[0], j + d[1], k + d[2])] <= 0; if (a === b) continue; const q = (s, t) => ix[id(i - s * u[0] - t * v[0], j - s * u[1] - t * v[1], k - s * u[2] - t * v[2])], A = q(0, 0), B = q(1, 0), C = q(1, 1), D = q(0, 1); a ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C); } }
  const N = new Float32Array(P.length), e = st * .6; for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setIndex(I); return o;
}

// ---------- renderer ----------
const VS = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Stage {
  constructor(w, h, W = 1080, H = 1920) {
    this.w = w; this.h = h; const c = this.canvas = document.createElement('canvas'); document.body.append(c); const r = this.r = new THREE.WebGLRenderer({ canvas: c, antialias: false, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.shadowMap.autoUpdate = false;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.one = new THREE.WebGLRenderTarget(w, h, { ...o, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) }); this.ref = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); this.sum = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.FloatType, depthBuffer: false });
    this.mips = [2, 4, 8, 16, 32].map(d => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), { ...o, depthBuffer: false })));
    this.key = new THREE.DirectionalLight(); this.sky = new THREE.DirectionalLight(); this.glow = new THREE.PointLight('#fff', 0, 0, 2); this.glow2 = new THREE.PointLight('#fff', 0, 0, 2);
    for (const l of [this.key, this.sky]) { l.castShadow = true; l.shadow.mapSize.set(1280, 1280); l.shadow.bias = -.0008; l.shadow.normalBias = .02; }
    this.scene = new THREE.Scene(); this.scene.add(this.key, this.key.target, this.sky, this.sky.target, this.glow, this.glow2); this.cam = new THREE.PerspectiveCamera(28, w / h, .1, 90); this.vcam = this.cam.clone();
    this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs.add(this.q);
    const env = new THREE.Scene(); env.background = new THREE.Color(.16, .17, .2); const bx = (p, a, b, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); }; bx([-6, 5, 5], 3.4, 6, 7); bx([7, 3, 1], 1.4, 7, 5); bx([0, 8, 1], 6, 2.5, 3); bx([0, 2, -8], 9, 2, 1.5); this.scene.environment = new THREE.PMREMGenerator(r).fromScene(env, .02).texture;
    const S = (f, u, x = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...x }), v = x => ({ value: x });
    // one pass -> fog (key light through its shadow map, lamps as glow) -> added to the sum
    this.fog = S(`varying vec2 u; uniform sampler2D t,d,s; uniform mat4 ip,cw,sm; uniform vec3 cp,kc,fc,g1,c1,g2,c2; uniform float w,den,seed,T,ca,kr,hf,beam;${NOISE}
      float lamp(vec3 o,vec3 r,float L,vec3 p){vec3 q=o-p;float b=dot(q,r),h=sqrt(max(dot(q,q)-b*b,.015));return (atan((L+b)/h)-atan(b/h))/h;}
      void main(){ vec3 c=min(texture2D(t,u).rgb,vec3(30.)); float z=texture2D(d,u).r; vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.); p=cw*vec4(p.xyz/p.w,1.); vec3 r=p.xyz-cp; float L=min(length(r),34.); r=normalize(r);
        float j=fract(h31(vec3(gl_FragCoord.xy,seed))+seed*.618), a=0., od=0.; const int n=9; float L0=max(0.,min(L,2.)),st=(L-L0)/float(n);
        for(int i=0;i<n;i++){ vec3 q=cp+r*(L0+(float(i)+j)*st); float e=den*exp(-max(q.y,0.)*hf)*(.55+.9*vn(q*.55+vec3(T*.12,0.,T*.07))); vec4 k=sm*vec4(q,1.); float sh=(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.)?step(k.z,texture2D(s,k.xy).r):1.;
          sh*=mix(1.,.12+1.7*pow(vn(vec3(k.xy*vec2(13.,13.),T*.25)),2.4)+ca*.5*caust(k.xy*1.5,T*.4),beam); a+=e*sh*exp(-od)*st; od+=e*st; }
        c=c*exp(-od)+kc*a+fc*(1.-exp(-od)); c+=(c1*lamp(cp,r,L,g1)+c2*lamp(cp,r,L,g2))*.016; gl_FragColor=vec4(c*w,1.); }`,
      { t: v(this.one.texture), d: v(this.one.depthTexture), s: v(null), ip: v(new THREE.Matrix4()), cw: v(new THREE.Matrix4()), sm: v(new THREE.Matrix4()), cp: v(V(0, 0, 0)), kc: v(new THREE.Color()), fc: v(new THREE.Color()), g1: v(V(0, 0, 0)), c1: v(new THREE.Color()), g2: v(V(0, 0, 0)), c2: v(new THREE.Color()), w: v(1), den: v(0), seed: v(0), T: U.time, ca: U.caustic, kr: U.keyRange, hf: v(.2), beam: v(0) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.blur = S(`varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 c=vec3(0.); float W=0.; for(int i=-5;i<=5;i++){ float w=exp(-float(i*i)/9.); vec3 s=texture2D(t,u+d*float(i)).rgb; if(th>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(th*.6,th*1.8,l); s=s/(1.+.04*l); } c+=s*w; W+=w; } gl_FragColor=vec4(c/W,1.); }`, { t: v(null), d: v(new THREE.Vector2()), th: v(0) });
    this.fin = S(`varying vec2 u; uniform sampler2D t,b0,b1,b2,b3,b4; uniform float s,ex,bl,wh; uniform vec2 px;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){ vec2 q=(u-.5)*vec2(1.,1.1); float r2=dot(q,q); vec2 o=q*r2*.0045; vec3 c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b); vec3 n=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25; c=max(c+(c-min(n,vec3(4.)))*.3*step(max(c.r,max(c.g,c.b)),4.),0.);
        vec3 b=texture2D(b0,u).rgb*.5+texture2D(b1,u).rgb*.6+texture2D(b2,u).rgb*.6+texture2D(b3,u).rgb*vec3(.75,.55,.5)+texture2D(b4,u).rgb*vec3(.8,.5,.45); c+=b*bl;
        c*=ex*(1.-1.05*r2); c=mix(c,vec3(9.,7.6,5.6),wh); c=aces(c*1.35); c=pow(c,vec3(1./2.2)); float lm=dot(c,vec3(.3,.59,.11)); c=clamp(mix(vec3(lm),c,1.14),0.,1.); c=mix(c,c*c*(3.-2.*c),.28); c+=(h(gl_FragCoord.xy)-.5)*.02; gl_FragColor=vec4(c,1.); }`,
      { t: v(this.sum.texture), ...Object.fromEntries(this.mips.map((m, i) => ['b' + i, v(m[1].texture)])), s: v(0), ex: v(1), bl: v(.3), wh: v(0), px: v(new THREE.Vector2(1 / w, 1 / h)) });
    // floor: planar reflection, wet or dry
    this.floorU = { tR: v(this.ref.texture), rm: v(new THREE.Matrix4()), rk: v(0), rr: v(.02), rp: v(0), sd: U.seed, fa: v(new THREE.Color()) };
    const fm = mat('#888', { rough: .8, bump: .5, bs: 2.2, rim: 0 }), ob = fm.onBeforeCompile; this.floorM = fm; fm.onBeforeCompile = s => { ob(s); Object.assign(s.uniforms, this.floorU); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tR; uniform mat4 rm; uniform float rk,rr,rp,sd; uniform vec3 fa;')
      .replace('#include <opaque_fragment>', `{ vec3 v=normalize(cameraPosition-vW); float d=length(vW.xz), a=rp*sin(d*9.-uT*3.2)*exp(-d*.32)*.05; vec2 n=normalize(vW.xz+1e-4)*a+(vec2(vn(vW*vec3(1.3,1.,2.6)+uT*.25),vn(vW.zyx*2.1+5.+uT*.2))-.5)*rp*.035; vec4 p=rm*vec4(vW,1.); vec2 u=p.xy/p.w; vec2 j=vec2(h31(vec3(gl_FragCoord.xy,sd)),h31(vec3(gl_FragCoord.yx,sd+9.)))-.5; u+=n+j*rr*vec2(.6,1.6); float f=.08+.92*pow(1.-clamp(v.y,0.,1.),4.); outgoingLight+=min(texture2D(tR,u).rgb,vec3(12.))*rk*f; outgoingLight=mix(outgoingLight,fa,smoothstep(7.,26.,d)); }\n#include <opaque_fragment>`); }; fm.customProgramCacheKey = () => 'floor';
    this.floor = mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), fm); this.floor.castShadow = false; this.scene.add(this.floor);
    this.bgU = { a: v(new THREE.Color()), b: v(new THREE.Color()), h: v(new THREE.Color()), hy: v(.5), hr: v(.3), T: U.time };
    this.bg = new THREE.Mesh(new THREE.SphereGeometry(44, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.bgU, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform vec3 a,b,h;uniform float hy,hr,T;${NOISE} void main(){vec3 d=normalize(p);float k=smoothstep(-.05,.6,d.y+.12*(fbm(d*4.+T*.03)-.5));vec3 c=mix(a,b,k);float g=length(vec2(d.x,d.y-hy));c+=h*exp(-g*g/(hr*hr));gl_FragColor=vec4(c,1.);}` })); this.scene.add(this.bg);
  }
  quad(m, rt, clear = true) { const r = this.r; this.q.material = m; r.setRenderTarget(rt); r.autoClear = clear; r.render(this.qs, this.qc); r.autoClear = true; }
  // L = look: pos, tgt, fov, focus, lens; key [x,y,z], keyC, keyI, soft; skyC, skyI; env; rimC, rimI; fogC, fogI (how much key light the air shows), den, hf, beam; bgA, bgB, haloC, haloY, haloR;
  // floorC, floorR, refl, reflR, ripple; caustic; g1 {p,c,i}, g2; bloom, ex, white; range, center
  render(L, N, seed = 0) {
    const { r, key, sky, scene, cam, vcam } = this, R = L.range ?? 6, c = V(...(L.center ?? [0, 2, 0])), col = (t, x) => t.set(x); U.seed.value = 0; U.caustic.value = L.caustic ?? 0; col(U.rimC.value, L.rimC ?? '#9fc4ff'); U.rimI.value = L.rimI ?? 1; scene.environmentIntensity = L.env ?? .3;
    for (const l of [key, sky]) { const s = l.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = .1; s.far = R * 5; s.updateProjectionMatrix(); l.target.position.copy(c); } U.keyRange.value = R * 5;
    key.color.set(L.keyC ?? '#fff'); key.intensity = L.keyI ?? 3; sky.color.set(L.skyC ?? '#cfe0ff'); sky.intensity = L.skyI ?? 1;
    for (const [l, g] of [[this.glow, L.g1], [this.glow2, L.g2]]) { l.intensity = g?.i ?? 0; if (g) { l.color.set(g.c); l.position.set(...g.p); } }
    const F = this.fog.uniforms; F.den.value = L.den ?? 0; F.hf.value = L.hf ?? .15; F.beam.value = L.beam ?? 0; F.kc.value.copy(key.color).multiplyScalar((L.keyI ?? 3) * (L.fogI ?? .3)); col(F.fc.value, L.fogC ?? '#000'); F.g1.value.copy(this.glow.position); F.c1.value.copy(this.glow.color).multiplyScalar(this.glow.intensity * (L.air ?? .3)); F.g2.value.copy(this.glow2.position); F.c2.value.copy(this.glow2.color).multiplyScalar(this.glow2.intensity * (L.air ?? .3)); F.w.value = 1 / N;
    const B = this.bgU; col(B.a.value, L.bgA); col(B.b.value, L.bgB); col(B.h.value, L.haloC ?? '#000'); B.h.value.multiplyScalar(L.haloI ?? 1); B.hy.value = L.haloY ?? .3; B.hr.value = L.haloR ?? .3; col(this.floorM.color, L.floorC); this.floorM.roughness = L.floorR ?? .8; const fu = this.floorU; fu.fa.value.copy(B.a.value); this.floorM.envMapIntensity = .15; this.floorM.userData.u.uBump.value = L.floorB ?? .04; fu.rk.value = L.refl ?? 0; fu.rr.value = L.reflR ?? .02; fu.rp.value = L.ripple ?? 0;
    cam.fov = L.fov ?? 28; cam.position.set(...L.pos); cam.up.set(0, 1, 0); cam.lookAt(...L.tgt); cam.updateProjectionMatrix(); const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), ax = [V(1, 0, 0), V(0, 1, 0), V(0, 0, -1)].map(a => a.applyQuaternion(q0)), foc = L.focus ?? p0.distanceTo(V(...L.tgt)), lens = L.lens ?? .04;
    const kd = V(...(L.key ?? [-4, 7, 5])).normalize(), t1 = V(0, 1, 0).cross(kd).normalize(), t2 = kd.clone().cross(t1), G = 2.39996;
    for (let i = 0; i < N; i++) { const e = Math.sqrt((i + .5) / N); U.seed.value = i + 1; F.seed.value = i + (seed % 7) * 31;
      key.position.copy(c).addScaledVector(kd.clone().addScaledVector(t1, Math.cos(i * G) * e * (L.soft ?? .16)).addScaledVector(t2, Math.sin(i * G) * e * (L.soft ?? .16)).normalize(), R * 2.5);
      const z = Math.sqrt(1 - (i + .5) / N * .9), b = i * G * 1.7 + .5, s = Math.sqrt(1 - z * z); sky.position.copy(c).add(V(Math.cos(b) * s, z, Math.sin(b) * s).multiplyScalar(R * 2.5));
      const lr = Math.sqrt(((i * 7) % N + .5) / N) * lens; cam.position.copy(p0).addScaledVector(ax[0], Math.cos(i * G * 2.3) * lr).addScaledVector(ax[1], Math.sin(i * G * 2.3) * lr); const tg = p0.clone().addScaledVector(ax[2], foc); cam.up.copy(ax[1]); cam.lookAt(tg); cam.setViewOffset(this.w, this.h, ((i * .618) % 1) - .5, ((i * .7549) % 1) - .5, this.w, this.h); cam.updateMatrixWorld(); r.shadowMap.needsUpdate = true;
      if (fu.rk.value > .005) { vcam.position.copy(cam.position); vcam.position.y *= -1; vcam.up.copy(ax[1]); vcam.up.y *= -1; tg.y *= -1; vcam.lookAt(tg); vcam.projectionMatrix.copy(cam.projectionMatrix); vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); vcam.updateMatrixWorld(); fu.rm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse); this.floor.visible = false; r.setRenderTarget(this.ref); r.render(scene, vcam); this.floor.visible = true; }
      r.setRenderTarget(this.one); r.render(scene, cam); F.s.value = key.shadow.map.depthTexture; F.sm.value.copy(key.shadow.matrix); F.ip.value.copy(cam.projectionMatrixInverse); F.cw.value.copy(cam.matrixWorld); F.cp.value.copy(cam.position); this.quad(this.fog, this.sum, i === 0); }
    cam.clearViewOffset(); let src = this.sum.texture; this.mips.forEach(([a, b], i) => { const u = this.blur.uniforms; u.t.value = src; u.th.value = i ? 0 : (L.thr ?? 1.3); u.d.value.set(1 / a.width, 0); this.quad(this.blur, a); u.t.value = a.texture; u.th.value = 0; u.d.value.set(0, 1 / a.height); this.quad(this.blur, b); src = b.texture; });
    const f = this.fin.uniforms; f.s.value = seed % 17; f.ex.value = L.ex ?? 1; f.bl.value = L.bloom ?? .3; f.wh.value = L.white ?? 0; this.quad(this.fin, null);
  }
}
// mix two looks (numbers, colours, arrays)
export function mixLook(a, b, k) { if (k <= 0) return { ...a }; if (k >= 1) return { ...b }; const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n], y = b[n]; o[n] = x === undefined ? y : y === undefined ? x : typeof x === 'number' ? lerp(x, y, k) : typeof x === 'string' ? '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString() : Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], k)) : k < .5 ? x : y; } return o; }
