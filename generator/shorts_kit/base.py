"""Shared film framework for Daily Spark Shorts (Neon-Flat, subtle motion). See README.md."""
import sys, os, json, math, subprocess
sys.path.insert(0, '/home/user/smartvids/generator')
from spark_style import *
from concurrent.futures import ProcessPoolExecutor
FPS = 30
# Rubric badge: set per film with env SHORT_RUBRIC / SHORT_COLOR (from channel/pick.mjs rubricName/color).
RUB = os.environ.get('SHORT_RUBRIC', 'Psych Friday'); RUBC = os.environ.get('SHORT_COLOR', '#c86bff')

class Story:
    def __init__(self, D):
        self.D = D
        self.lines = {l['id']: l for l in json.load(open(f'{D}/voice/lines.json'))}
        self.words = json.load(open(f'{D}/voice/words.json'))
        import soundfile as sf
        self.T = sf.info(f'{D}/mix.wav').duration
        self.END = self.T - 2.2
    def s(self, id): return self.lines[id]['t0']
    def e(self, id): return self.lines[id]['t1']
    def scene(self, t):
        cur = None
        for id, l in self.lines.items():
            if t >= l['t0'] - .15: cur = id
        return cur or list(self.lines)[0]
    def word(self, line, w, n=0):
        hits = [x for x in self.words if x['line'] == line and x['w'].lower().strip('.,!?:;') == w.lower()]
        return hits[n]['t0']

def since(t, t0, dur=.45): return clamp((t - t0) / dur)

def render(story, frame, name):
    D = story.D; os.makedirs(f'{D}/f', exist_ok=True)
    n = int(story.T * FPS)
    path = os.path.abspath(sys.argv[0])
    with ProcessPoolExecutor(4) as ex: list(ex.map(_save, [(path, D, i) for i in range(n)], chunksize=8))
    ff = ['ffmpeg', '-y', '-loglevel', 'error']
    subprocess.run(ff + ['-framerate', str(FPS), '-i', f'{D}/f/%05d.jpg', '-i', f'{D}/mix.wav', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
                        '-c:a', 'aac', '-b:a', '192k', '-shortest', f'{D}/mixed.mp4'], check=True)
    subprocess.run([sys.executable, '/home/user/smartvids/generator/burn_captions.py', f'{D}/mixed.mp4', f'{D}/voice', f'{D}/final.mp4'], check=True)
    # contact sheet: one frame every 2 s
    subprocess.run(ff + ['-i', f'{D}/final.mp4', '-vf', 'fps=0.5,scale=270:-1,tile=7x3', '-frames:v', '1', f'{D}/sheet.jpg'], check=True)

_MOD = {}
def _save(a):
    path, D, i = a
    if path not in _MOD:
        import importlib.util
        sp = importlib.util.spec_from_file_location('short_mod', path); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); _MOD[path] = m
    _MOD[path].frame(i / FPS).save(f'{D}/f/{i:05d}.jpg', quality=93)

# ---- shared drawings ----
def head(c, x, y, r, skin=SKIN, hair=darker(CORAL, .45), eyes='open', look=(0, 0), mouth='smile', halo=0.):
    c.ellipse(x, y + r * .05, r * .92, r, skin, halo=halo)
    c.detail([(x + r * 1.0 * math.cos(a), y - r * .1 + r * 1.0 * math.sin(a)) for a in [math.pi + i * math.pi / 30 for i in range(31)]] +
             [(x + r * .8, y - r * .35), (x, y - r * .62), (x - r * .8, y - r * .35)], hair)
    for ex in (-.33, .33):
        X, Y = x + ex * r, y + .1 * r
        if eyes == 'closed':
            c.d.arc(((X - .15 * r) * 2, (Y - .1 * r) * 2, (X + .15 * r) * 2, (Y + .1 * r) * 2), 10, 170, fill=INK, width=int(r * .05 * 2))
        else:
            c.circle(X, Y, .14 * r, WHITE, rim=False); c.circle(X + look[0] * .06 * r, Y + look[1] * .05 * r, .07 * r, INK, rim=False)
    if mouth == 'smile':
        c.d.arc(((x - .22 * r) * 2, (y + .3 * r) * 2, (x + .22 * r) * 2, (y + .55 * r) * 2), 20, 160, fill=darker(skin, .45), width=int(r * .05 * 2))
    elif mouth == 'flat':
        c.line([(x - .15 * r, y + .5 * r), (x + .15 * r, y + .5 * r)], darker(skin, .45), r * .05)
    elif mouth == 'o':
        c.ellipse(x, y + .48 * r, .08 * r, .11 * r, darker(skin, .5), rim=False)

def bubble(c, x, y, rx, ry, fill=lighter(BG2, .15), tail=None, scale=1.):
    if scale < .02: return
    rx, ry = rx * scale, ry * scale
    c.ellipse(x, y, rx, ry, fill, halo=.25)
    if tail:
        for k, rr in ((.35, .07), (.62, .045)):
            c.circle(x + (tail[0] - x) * (1 - k) * .3 + (tail[0] - x) * k, y + ry * .9 + (tail[1] - y - ry * .9) * k, ry * rr * 2.4 * scale, fill, rim=False)

def check(c, x, y, s=40, col=TEAL):
    c.line([(x - s * .6, y), (x - s * .15, y + s * .45), (x + s * .7, y - s * .5)], col, s * .28)

def cross(c, x, y, s=40, col=PINK):
    c.line([(x - s * .5, y - s * .5), (x + s * .5, y + s * .5)], col, s * .28); c.line([(x - s * .5, y + s * .5), (x + s * .5, y - s * .5)], col, s * .28)

_rect = Canvas.rect
def _safe_rect(self, x0, y0, x1, y1, fill, radius=24, rim=True):
    if x1 - x0 < 2 or y1 - y0 < 2: return
    if rim and (y1 - y0 < RIM * 1.5 or x1 - x0 < RIM * 1.5): rim = False
    radius = min(radius, (x1 - x0) / 2, (y1 - y0) / 2)
    _rect(self, x0, y0, x1, y1, fill, radius, rim)
Canvas.rect = _safe_rect
