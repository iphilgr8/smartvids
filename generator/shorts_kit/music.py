"""music.py DIR KEY (any word, e.g. the film slug; unknown keys get a progression picked from the key): writes DIR/mix.wav from DIR/voice/narration.wav + kalimba/harp bed, length = voice + 2.4 s end card."""
import sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
import os, zlib
sys.path.insert(0, os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar'))
from core.audio import pluck as P
from core.audio.sfx import SR
D = sys.argv[1]; PROGS = {'dreams': [('D4','F4','A4','C5'),('Bb3','D4','F4','A4'),('G3','Bb3','D4','F4'),('A3','C#4','E4','A4')],
 'faces': [('C4','E4','G4','B4'),('A3','C4','E4','G4'),('F3','A3','C4','E4'),('G3','B3','D4','G4')],
 'music': [('E4','G4','B4','D5'),('C4','E4','G4','B4'),('A3','C4','E4','G4'),('B3','D#4','F#4','B4')],
 'culture': [('G3','B3','D4','F#4'),('E3','G3','B3','D4'),('C4','E4','G4','B4'),('D4','F#4','A4','C5')]}
KEY = sys.argv[2] if len(sys.argv) > 2 else 'dreams'
prog = PROGS.get(KEY) or list(PROGS.values())[zlib.crc32(KEY.encode()) % len(PROGS)]
v, vsr = sf.read(f'{D}/voice/narration.wav'); v = resample_poly(v, 48000, vsr)
T = len(v) / 48000 + 2.6; n = int(T * SR); m = np.zeros(n + SR * 8)
beat = 60 / 84; i = 0; t = 0.0
while t < T:
    ch = prog[(i // 8) % 4]; k = i % 8
    note = ch[[0, 2, 1, 3, 2, 1, 3, 2][k]]
    x = P.pluck('kalimba', note, 1.6, vel=.5 + .15 * (k == 0)); s = int(t * SR); m[s:s + len(x)] += x
    if k == 0:
        b = P.pluck('harp', P.midi(ch[0]) - 12, 3.0, vel=.55); m[s:s + len(b)] += .8 * b
    i += 1; t += beat / 2
m = m[:n]; m = resample_poly(m, 48000, SR) if SR != 48000 else m; n = int(T * 48000); m = np.pad(m, (0, max(0, n - len(m))))[:n]
tt = np.arange(n) / 48000; m *= np.minimum(1, np.minimum(tt / .8, (T - tt) / 1.2))
v = np.pad(v, (0, n - len(v)))
m = m / (np.sqrt(np.mean(m ** 2)) + 1e-9); vr = np.sqrt(np.mean(v[np.abs(v) > .01] ** 2))
out = v / vr * .2 + m * .2 * 10 ** (-12 / 20)
out = out / np.abs(out).max() * .9
sf.write(f'{D}/mix.wav', np.stack([out, out], 1), 48000); print(T)
