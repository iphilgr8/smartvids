// Renders a print-look film from its project folder D (film.js, voice/, mix.wav or mix2.wav).
//   node render.js D stills 1.2 8.6 20.3   -> D/stills.jpg (fast check, captions included)
//   node render.js D                       -> D/final.mp4, D/poster.jpg, D/sheet.jpg   (all frames, 3 browsers side by side)
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const [D, mode, ...rest] = [path.resolve(process.argv[2]), ...process.argv.slice(3)], KIT = __dirname, VENDOR = path.join(os.homedir(), '.local/clay3d');
const env = { ...process.env, PATH: path.join(os.homedir(), '.local/funke-bin') + ':' + process.env.PATH };
const PAGE = `<!doctype html><body style="margin:0"><script type="importmap">{"imports":{"three":"/vendor/node_modules/three/build/three.module.js","three/addons/":"/vendor/node_modules/three/examples/jsm/"}}</script><script type="module">try{await import('/film.js');window.ready='ok'}catch(e){window.ready='ERR '+e.stack}</script>`;
const TYPE = { '.js': 'text/javascript', '.json': 'application/json' }, pad = i => String(i).padStart(5, '0'), ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { env, stdio: 'inherit' });
async function open() {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); } const f = u.startsWith('/kit/') ? path.join(KIT, u.slice(5)) : u.startsWith('/vendor/') ? path.join(VENDOR, u.slice(8)) : path.join(D, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text())); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 90000 }); const ok = await p.evaluate('window.ready'), close = async () => { await br.close(); srv.close(); }; if (ok !== 'ok') { await close(); throw new Error(ok); }
  return { p, close, shot: async i => Buffer.from((await p.evaluate(i => { fr(i); return document.querySelector('canvas').toDataURL('image/jpeg', .95); }, i)).split(',')[1], 'base64') };
}
(async () => {
  if (mode === 'stills') { const b = await open(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'print-')); for (const [k, x] of rest.entries()) fs.writeFileSync(`${tmp}/${pad(k)}.jpg`, await b.shot(Math.round(x * 12))); await b.close(); const n = Math.min(6, rest.length); ff(['-i', `${tmp}/%05d.jpg`, '-vf', `scale=400:-1,tile=${n}x${Math.ceil(rest.length / n)}`, '-frames:v', '1', '-q:v', '2', `${D}/stills.jpg`]); return fs.rmSync(tmp, { recursive: true }); }
  if (mode === 'part') { const [a, z] = rest.map(Number), b = await open(); for (let i = a; i < z; i++) fs.writeFileSync(`${D}/f/${pad(i)}.jpg`, await b.shot(i)); return b.close(); }
  const b = await open(), n = await b.p.evaluate('frames_'); await b.close(); fs.rmSync(`${D}/f`, { recursive: true, force: true }); fs.mkdirSync(`${D}/f`, { recursive: true }); const J = 3; console.log(n, 'frames');
  await Promise.all(Array.from({ length: J }, (_, k) => new Promise((ok, no) => spawn(process.execPath, [__filename, D, 'part', Math.floor(k * n / J), Math.floor((k + 1) * n / J)], { stdio: 'inherit' }).on('exit', c => c ? no(new Error('part failed')) : ok()))));
  const len = String(n / 12);
  ff(['-framerate', '12', '-i', `${D}/f/%05d.jpg`, '-i', `${D}/${fs.existsSync(`${D}/mix2.wav`) ? 'mix2.wav' : 'mix.wav'}`, '-t', len, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', '24', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', `loudnorm=I=-14:TP=-1.5:LRA=11,apad,afade=t=out:st=${n / 12 - .5}:d=0.5`, '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', `${D}/final.mp4`]);
  ff(['-ss', '1.4', '-i', `${D}/final.mp4`, '-frames:v', '1', '-q:v', '2', `${D}/poster.jpg`]); ff(['-i', `${D}/final.mp4`, '-vf', 'fps=1,scale=270:-1,tile=8x4', '-frames:v', '1', '-q:v', '3', `${D}/sheet.jpg`]);
  console.log(`${D}/final.mp4`, (fs.statSync(`${D}/final.mp4`).size / 1e6).toFixed(1), 'MB', len, 's');
})().catch(e => { console.error(e.message); process.exit(1); });
