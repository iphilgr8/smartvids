// Renders a clay film from its project folder D (film.js, voice/, mix.wav or mix2.wav).
//   node render.js D stills 1.2 8.6 20.3     -> D/stills.jpg (fast check, 8 light passes)
//   node render.js D                         -> D/final.mp4 with burned captions, D/poster.jpg, D/sheet.jpg (4 browsers side by side)
// Frames land in D/f; existing ones are skipped, so after a fix delete only the changed frames (12 per second) and run again.
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const [D, mode, ...rest] = [path.resolve(process.argv[2]), ...process.argv.slice(3)], KIT = __dirname, VENDOR = path.join(os.homedir(), '.local/clay3d');
const env = { ...process.env, PATH: path.join(os.homedir(), '.local/funke-bin') + ':' + process.env.PATH }, PY = path.join(os.homedir(), '.local/funke-venv/bin/python');
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three/ttf.js":"/vendor/ttf.js","three":"/vendor/node_modules/three/build/three.module.js","three/addons/":"/vendor/node_modules/three/examples/jsm/"}}</script><script type="module">try{await import('/film.js');window.ready='ok'}catch(e){window.ready='ERR '+e.stack}</script>`;
const TYPE = { '.js': 'text/javascript', '.json': 'application/json' };
function serve() {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); }
    const f = u.startsWith('/kit/') ? path.join(KIT, u.slice(5)) : u.startsWith('/vendor/') ? path.join(VENDOR, u.slice(8)) : path.join(D, u);
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  return new Promise(k => srv.listen(0, '127.0.0.1', () => k(srv)));
}
async function open(width) {
  const srv = await serve(), br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await br.newPage({ viewport: { width: 540, height: 960 } }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?w=${width}`); await p.waitForFunction('window.ready', null, { timeout: 90000 });
  const ok = await p.evaluate('window.ready'); if (ok !== 'ok') { await br.close(); srv.close(); throw new Error(ok); }
  const shot = async (i, n, q) => Buffer.from((await p.evaluate(([i, n, q]) => { fr(i, n); return document.querySelector('canvas').toDataURL('image/jpeg', q); }, [i, n, q])).split(',')[1], 'base64');
  return { p, shot, close: async () => { await br.close(); srv.close(); } };
}
const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { env, stdio: 'inherit' });
const pad = i => String(i).padStart(5, '0');
(async () => {
  if (mode === 'stills') {
    const b = await open(720), t = rest.map(Number), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clay-'));
    for (const [k, x] of t.entries()) fs.writeFileSync(`${tmp}/${pad(k)}.jpg`, await b.shot(Math.round(x * 12), 8, .92));
    await b.close(); ff(['-i', `${tmp}/%05d.jpg`, '-vf', `scale=360:-1,tile=${t.length}x1`, '-frames:v', '1', `${D}/stills.jpg`]); fs.rmSync(tmp, { recursive: true }); return;
  }
  if (mode === 'check') { // node render.js D check [every n-th frame]: objects that are pushed into each other
    const b = await open(180), n = await b.p.evaluate('frames_ - 27'), cuts = await b.p.evaluate('cuts_'), hit = {};
    for (let i = 0; i < n; i += Number(rest[0] || 3)) for (const [x, y, d] of await b.p.evaluate(i => overlaps_(i), i)) { const id = cuts.filter(c => i / 12 >= c.t - 1e-6).pop().id, k = `${id}: ${x} / ${y}`, h = hit[k] ??= { d: 0, t: [] }; h.d = Math.max(h.d, d); h.t.push(+(i / 12).toFixed(2)); }
    await b.close(); for (const [k, h] of Object.entries(hit)) console.log(`${k}  depth ${h.d}  ${h.t[0]}s to ${h.t.at(-1)}s (${h.t.length}x)`); console.log(`${Object.keys(hit).length} overlapping pairs`); return;
  }
  if (mode === 'part') {
    const [a, z] = rest.map(Number), b = await open(900);
    for (let i = a; i < z; i++) { const f = `${D}/f/${pad(i)}.jpg`; if (fs.existsSync(f)) continue; fs.writeFileSync(f + '.part', await b.shot(i, 12, .95)); fs.renameSync(f + '.part', f); }
    return b.close();
  }
  const b = await open(360), n = await b.p.evaluate('frames_'); await b.close(); fs.mkdirSync(`${D}/f`, { recursive: true });
  const todo = Array.from({ length: n }, (_, i) => i).filter(i => !fs.existsSync(`${D}/f/${pad(i)}.jpg`)), J = Math.min(4, os.cpus().length); console.log(`${todo.length} of ${n} frames to render`);
  if (todo.length) await Promise.all(Array.from({ length: J }, (_, k) => new Promise((ok, no) => {
    const a = todo[Math.floor(k * todo.length / J)], z = k + 1 < J ? todo[Math.floor((k + 1) * todo.length / J)] : n;
    spawn(process.execPath, [__filename, D, 'part', a, z], { stdio: 'inherit' }).on('exit', c => c ? no(new Error('part failed')) : ok());
  })));
  const mix = fs.existsSync(`${D}/mix2.wav`) ? 'mix2.wav' : 'mix.wav';
  ff(['-framerate', '12', '-i', `${D}/f/%05d.jpg`, '-i', `${D}/${mix}`, '-frames:v', String(n * 2), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', '24', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-shortest', `${D}/mixed.mp4`]);
  execFileSync(PY, [path.join(KIT, '../burn_captions.py'), `${D}/mixed.mp4`, `${D}/voice`, `${D}/final.mp4`, '--crf', '25', '--y', '1500'], { env, stdio: 'ignore' });
  ff(['-ss', '2.2', '-i', `${D}/final.mp4`, '-frames:v', '1', '-q:v', '2', `${D}/poster.jpg`]); ff(['-i', `${D}/final.mp4`, '-vf', 'fps=0.5,scale=280:-1,tile=8x4', '-frames:v', '1', `${D}/sheet.jpg`]);
  console.log(`${D}/final.mp4`, (fs.statSync(`${D}/final.mp4`).size / 1e6).toFixed(1), 'MB');
})().catch(e => { console.error(e.message); process.exit(1); });
