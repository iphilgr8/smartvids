"""sfx.py DIR: adds quiet sound effects to DIR/mix.wav (from shorts_kit/music.py) and writes DIR/mix2.wav.

DIR/sfx.json is a list of [sound, seconds, gain, options]. Sounds: whoosh {d, lo, hi, up}, pop {f, d}, boing {d}, tick {}, slow {d}
(a tape slowing down). Gains 0.1 to 0.5; the effects stay well below the voice.
"""
import sys, json
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
D = sys.argv[1]; m, sr = sf.read(f'{D}/mix.wav'); lines = json.load(open(f'{D}/voice/lines.json'))
n = int((max(l['t1'] for l in lines) + .35 + 2.25) * sr); m = np.pad(m, ((0, max(0, n - len(m))), (0, 0)))[:n]; rng = np.random.default_rng(3)
def T(d): return np.arange(int(d * sr)) / sr
def whoosh(d=1., lo=300, hi=1800, up=.5):
    k = int(d * sr); x = rng.standard_normal(k); u = np.linspace(0, 1, k); out = np.zeros(k); pos = np.where(u < up, u / up, 1 - (u - up) / (1 - up + 1e-9))
    for b in range(24):
        c = lo * (hi / lo) ** (b / 23); out += sosfilt(butter(2, [c * .8, c * 1.25], 'band', fs=sr, output='sos'), x) * np.exp(-((pos - b / 23) / .16) ** 2)
    return out / np.abs(out).max() * np.clip(np.sin(np.pi * u), 0, 1) ** .8
def pop(f=420, d=.09): t = T(d); return np.sin(2 * np.pi * (f * t + f * 2.2 * t * t)) * np.exp(-t * 38)
def boing(d=.9): t = T(d); return np.sin(2 * np.pi * 95 * t + 7 * np.sin(2 * np.pi * 8.5 * t) * np.exp(-t * 3)) * np.exp(-t * 4.5)
def tick(): t = T(.03); return np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 220)
def slow(d=1.3): t = T(d); return np.sin(2 * np.pi * np.cumsum(300 * np.exp(-t * 2.3) + 45) / sr) * np.minimum(1, t * 30) * np.exp(-t * 1.6)
SOUNDS = dict(whoosh=whoosh, pop=pop, boing=boing, tick=tick, slow=slow); fx = np.zeros(n)
for name, t, gain, *opt in json.load(open(f'{D}/sfx.json')):
    i = int(t * sr); x = SOUNDS[name](**(opt[0] if opt else {}))[:max(0, n - i)]; fx[i:i + len(x)] += x * gain
o = m + fx[:, None] * .42; o *= .92 / np.abs(o).max(); k = int(.6 * sr); o[-k:] *= np.linspace(1, 0, k)[:, None]
sf.write(f'{D}/mix2.wav', o, sr)
