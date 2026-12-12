import numpy as np, soundfile as sf
from scipy.signal import resample_poly
v, sr = sf.read('/tmp/vt/out/narration.wav'); v = resample_poly(v, 48000, sr); sr = 48000
T = 21.6; n = int(T * sr); t = np.arange(n) / sr
v = np.pad(v, (0, max(0, n - len(v))))[:n]
# gentle compression on voice
env = np.convolve(np.abs(v), np.ones(480) / 480, 'same'); g = 1 / np.maximum(1, (env / 0.15) ** 0.5); v = v * g
m = np.zeros(n)
for f in (110, 164.8, 220, 277.2):   # soft A-major pad
    m += 0.02 * np.sin(2 * np.pi * f * t) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 6.4))
for k in np.arange(0.5, T, 0.6):   # clock tick
    i = int(k * sr); L = int(0.03 * sr)
    if i + L < n: m[i:i + L] += 0.05 * np.random.randn(L) * np.exp(-np.arange(L) / (0.004 * sr))
fade = np.minimum(1, np.minimum(t / 0.5, (T - t) / 0.8)); m *= fade
out = v / np.abs(v).max() * 0.8 + m
sf.write('/tmp/vt/mix.wav', np.stack([out, out], 1) * 0.9, sr)
