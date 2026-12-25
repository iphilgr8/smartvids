import { buffers, printPass, THREE, V, clay, init, Jumper, Studio, C } from './lib.js'; import * as W from './world.js';
let S, sc, cam, J;
export async function start() { await init(); const q = new URLSearchParams(location.search); S = new Studio(1080, 1920, +(q.get('w') || 1080), +(q.get('w') || 1080) * 16 / 9);
  sc = new THREE.Scene(); sc.background = new THREE.Color('#7cc27a').convertSRGBToLinear(); sc.add(W.ground()); const T = W.tower(17); T.position.set(-3.4, 0, -1.2); sc.add(T); const N = new W.Net(5.2); N.g.position.set(.3, 0, 0); sc.add(N.g);
  J = new Jumper(); J.g.position.set(.25, 11.9, .3); J.g.rotation.set(-Math.PI / 2 + .25, .12, .3, 'YXZ'); sc.add(J.g);
  J.pose({ arms: [[-.95, .75, .25], [-1.0, 1.25, .95], [.95, .7, .2], [1.0, .75, 1.05]], legs: [[-.35, -.25, .55], [-.5, -.85, .75], [.4, -.2, .75], [.55, -.6, 1.25]], look: [.1, .5], mouth: 'O', brow: 1, eye: 1.12, head: [-.1, .1, .1] });
  [[2.6, 9, -2.2, 1.1, 1], [-1.8, 7, 3.4, 1, 2], [3, 6, 2.6, 1.2, 5]].forEach(([x, y, z, s, k]) => { const c = W.cloud(s, k); c.position.set(x, y, z); sc.add(c); });
  cam = new THREE.PerspectiveCamera(56, 9 / 16, .1, 120); cam.position.set(.9, 16.4, 2.7); cam.lookAt(.15, 11.3, -.1);
  J.watchUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.2, -.35, .3)); J.watch.quaternion.copy(J.watchUp); J.watch.scale.setScalar(1.25);
  const LL = { center: V(0, 9, 0), range: 11, key: [5, 8, 3] };
  window.riso = () => { const b = buffers(S, sc, cam, LL, 1080, 1920); printPass(S, b, `
    vec3 lit(vec2 p){ vec3 a=g(texture2D(A,p).rgb); if(a.g>a.r*1.08&&a.g>a.b*1.02) a=mix(vec3(.80,.93,.80),vec3(.99,.93,.66),smoothstep(.45,.75,a.g)); return a; }
    float dots(vec2 px,float an,float v,float s){ float c=cos(an),n=sin(an); vec2 q=mat2(c,-n,n,c)*px/s; vec2 f=fract(q)-.5; float d=length(f); float r=sqrt(clamp(v,0.,1.))*.72; return smoothstep(r+.09,r-.09,d); }
    void main(){ vec2 px=gl_FragCoord.xy; vec2 o1=vec2(6.,-3.)/R,o2=vec2(-5.,5.)/R;
      vec3 c1=lit(u+o1), c2=lit(u), c3=lit(u+o2); float grain=fb(px*.9)*.5+hs(px)*.5;
      float pink=clamp(1.08-c1.g*1.15,0.,1.), blue=clamp(1.05-c2.r*1.22,0.,1.), yel=clamp(1.02-c3.b*1.25,0.,1.);
      float sh=1.-smoothstep(.05,.7,texture2D(B,u).r); pink=max(pink-.12,0.)*1.12; yel=max(yel-.08,0.)*1.05; blue=max(blue-.1,0.)*1.1; blue=max(blue,sh*.5+blue*.6*sh); yel*=.95;
      float P=mix(dots(px,.26,pink,13.),1.,smoothstep(.8,.95,pink)), K=mix(dots(px,1.31,blue,13.),1.,smoothstep(.85,.97,blue)), Y=mix(dots(px,0.,yel,13.),1.,smoothstep(.75,.9,yel));
      float wear=.80+.2*smoothstep(.25,.6,grain); P*=wear*(.9+.1*ns(px*.02)); K*=wear; Y*=wear;
      float e=edge(u+vec2(2.,-2.)/R,2.4); K=max(K,e*.95*wear);
      vec3 col=vec3(.965,.94,.885)*(.975+.05*fb(px*.25)); col*=mix(vec3(1.),vec3(1.,.83,.12),Y); col*=mix(vec3(1.),vec3(1.,.30,.47),P); col*=mix(vec3(1.),vec3(.10,.27,.62),K);
      gl_FragColor=vec4(col,1.); }`); return 1; };
  window.ink = () => { const b = buffers(S, sc, cam, LL, 1080, 1920); printPass(S, b, `
    float hatch(vec2 px,float an,float s,float w){ float c=cos(an),n=sin(an); vec2 q=mat2(c,-n,n,c)*px; q.y+=5.*ns(q*.012)+1.5*ns(q*.06); float f=abs(fract(q.y/s)-.5)*s; float br=smoothstep(.22,.34,ns(vec2(q.x*.02,floor(q.y/s)*7.3))); return smoothstep(w+.7,w-.7,f)*br; }
    void main(){ vec2 px=gl_FragCoord.xy; vec2 wob=(vec2(ns(px*.018),ns(px*.018+40.))-.5)*5.+(vec2(ns(px*.09),ns(px*.09+9.))-.5)*2.; vec2 p=u+wob/R; vec4 d=texture2D(D,p);
      vec3 a=g(texture2D(A,u+wob*.8/R).rgb); float l=texture2D(B,p).r; float far=smoothstep(7.,18.,d.a);
      float L=lum(a); vec3 warm=mix(vec3(L),a,.72); vec3 pal=mix(warm*vec3(1.04,.99,.95)+.07,vec3(.98,.86,.74),far*.35);
      if(a.g>a.r*1.08&&a.g>a.b*1.02) pal=mix(vec3(.45,.72,.72),vec3(.985,.80,.60),smoothstep(.60,.655,L)); 
      float s1=1.-smoothstep(.40,.50,l), s0=1.-smoothstep(.02,.10,l); pal=mix(pal,pal*vec3(.74,.66,.86),s1); 
      float w=mix(3.1,1.4,far); float e=edge(p,w); float h=max(hatch(px,.75,12.,1.25)*s1*(1.-far*.4),hatch(px,-.55,13.,1.2)*s0*(1.-far*.6));
      vec3 col=pal*(.965+.07*fb(px*.04)); col=mix(col,vec3(.10,.08,.17),clamp(max(e,h*.85),0.,1.)); gl_FragColor=vec4(col,1.); }`); return 1; };
  window.shot = (N) => { const a = performance.now(); S.render(sc, cam, { center: V(0, 9, 0), range: 11, key: [5, 8, 3], focus: 4.6, lens: .05, keyI: 3.1, skyI: 1.7, hem: .4 }, N); S.r.getContext().finish(); const p = new Uint8Array(4); S.r.getContext().readPixels(0, 0, 1, 1, 6408, 5121, p); return performance.now() - a; }; }
