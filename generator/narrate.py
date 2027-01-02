"""Narration + subtitle cues for one film, fully offline. English (default): Kokoro. German: Piper.

  python generator/narrate.py script.json OUT_DIR [--check]

script.json — the narration, one entry per spoken sentence (or short group of sentences):
  {
    "lang": "en",                      # optional: en (default, Kokoro) | de (Piper)
    "voice": "am_onyx:0.5+am_fenrir:0.5",  # optional: leave voice, speed and master out for the house narrator (HOUSE below).
                                       #   One Kokoro voice or a blend with weights; others: af_heart, am_michael (male),
                                       #   bm_george (British male), bf_emma (British female), am_fenrir, af_bella …
                                       # de: thorsten-high (default) | thorsten-emotional | kerstin | eva
    "master": "epic",                  # cinematic voice chain (warm lows, compression, short dark hall); "none" = off
    "speed": 1.0,                      # 1.0 = natural Shorts pace; 0.9 slower, 1.1 faster
    "lead": 0.25,                      # optional: seconds of silence before the first line
    "lines": [
      {"id": "hook", "text": "This liquid changes color all by itself.", "pause": 0.4},
      {"id": "age",  "text": "It is 4.5 billion years old.", "say": "It is four and a half billion years old.", "at": 6.0}
    ]
  }
  text   what the subtitles show (digits allowed: "In 30 seconds")
  say    optional: what the voice reads, when it differs (numbers spelled out, hard names spelled phonetically)
  pause  optional: silence after this line in seconds (default 0.3)
  at     optional: start this line no earlier than this time (s), to hold a visual moment
  speaker optional (de thorsten-emotional only): neutral | amused | surprised | whisper | angry | sleepy | disgusted | drunk

Writes into OUT_DIR:
  narration.wav     the whole voice track (mono; 24 kHz Kokoro, 22.05 kHz de, 48 kHz with master), already placed in time; mix it from t=0
  lines.json        per line: id, text, t0, t1 (seconds in the film)
  cues.json         subtitle cues [{t0, t1, text}] cut into Shorts-sized chunks (≤ 3–5 words, ≤ 26 chars)
  words.json        every word with an estimated t0/t1 (for word-by-word highlight in the burned captions)
  subtitles_<lang>.srt  the same cues as SRT (also uploaded to YouTube as a caption track)
  <id>.wav, dur.json  the single lines (same layout as lemo core/tts/tts.py)
--check transcribes every line with Whisper (generator/asr.py) and fails if a line is misheard badly.

Build the film's timeline from lines.json / cues.json: the voice leads, the picture follows it.
"""
import sys, os, json, re, wave, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.environ.get('FUNKE_TTS_MODELS', os.path.expanduser('~/.local/funke-tts'))
VOICES = {   # name -> (folder, onnx file); fetched by generator/setup.sh from the sherpa-onnx GitHub release "tts-models"
    'thorsten-high': ('vits-piper-de_DE-thorsten-high', 'de_DE-thorsten-high.onnx'),
    'thorsten-emotional': ('vits-piper-de_DE-thorsten_emotional-medium', 'de_DE-thorsten_emotional-medium.onnx'),
    'kerstin': ('vits-piper-de_DE-kerstin-low', 'de_DE-kerstin-low.onnx'),
    'eva': ('vits-piper-de_DE-eva_k-x_low', 'de_DE-eva_k-x_low.onnx'),
}
MAX_CHARS, MAX_WORDS = 26, 5


KOKORO = ('kokoro', 'kokoro-v1.0.onnx', 'voices-v1.0.bin')   # from github.com/thewh1teagle/kokoro-onnx releases


# the channel's narrator "Der Erzähler", picked by Philipp on 2026-12-30; used when an English script names no voice
HOUSE = {'voice': 'am_onyx:0.5+am_fenrir:0.5', 'speed': 0.95, 'master': 'epic'}


def epic(a, sr):
    """Cinematic narrator chain on the whole voice track. Adds no delay, so subtitle times stay valid."""
    from pedalboard import (Pedalboard, HighpassFilter, LowShelfFilter, PeakFilter, HighShelfFilter, Compressor,
                            Distortion, Gain, Reverb, Limiter)
    from scipy.signal import resample_poly
    if sr != 48000:
        g = np.gcd(sr, 48000); a = resample_poly(a, 48000 // g, sr // g).astype(np.float32)
    sr = 48000
    a = a / max(1e-6, np.abs(a).max()) * .7
    dry = Pedalboard([HighpassFilter(55), LowShelfFilter(140, 3.5), PeakFilter(380, -2.5, .9), PeakFilter(3200, 2, .8),
                      HighShelfFilter(9000, 1.5), Compressor(-22, 3, 8, 120), Gain(4)])(a, sr)
    # parallel saturation gives phone speakers harmonics of the low voice they cannot play themselves
    warm = Pedalboard([HighpassFilter(90), Distortion(14), HighpassFilter(150), HighShelfFilter(4000, -12)])(dry, sr)
    hall = Pedalboard([HighpassFilter(250), HighShelfFilter(5000, -6), Reverb(.62, .55, 1.0, 0.0, .8)])(dry, sr)
    rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
    mix = dry + warm * (.16 * rms(dry) / rms(warm)) + hall * (.13 * rms(dry) / rms(hall))
    return Pedalboard([Limiter(-1.5, 120)])(mix.astype(np.float32), sr) * .95, sr


class Engine:
    """Kokoro for English, Piper for German; synth(text, speed, speaker) -> (float32 mono, sample_rate), silence trimmed."""

    def __init__(self, lang, name):
        self.lang = lang
        if lang == 'de':
            from piper import PiperVoice
            name = name or 'thorsten-high'
            if name not in VOICES:
                sys.exit(f'narrate.py: unknown German voice {name!r}; choose one of {", ".join(VOICES)}')
            folder, onnx = VOICES[name]
            path = os.path.join(MODELS, folder, onnx)
            if not os.path.exists(path):
                sys.exit(f'narrate.py: voice model missing at {path}\n  run: . generator/setup.sh')
            self.piper = PiperVoice.load(path); self.sr = self.piper.config.sample_rate
        else:
            from kokoro_onnx import Kokoro
            model, voices = (os.path.join(MODELS, KOKORO[0], f) for f in KOKORO[1:])
            if not os.path.exists(model):
                sys.exit(f'narrate.py: Kokoro model missing at {model}\n  run: . generator/setup.sh')
            self.kokoro = Kokoro(model, voices); self.voice = name or HOUSE['voice']
            self.gb = self.voice[:1] == 'b'
            if '+' in self.voice:
                parts = [p.split(':') for p in self.voice.split('+')]
                self.voice = sum(self.kokoro.get_voice_style(v) * float(w) for v, w in parts)
            elif self.voice not in self.kokoro.get_voices():
                sys.exit(f'narrate.py: unknown voice {self.voice!r}; available: {", ".join(self.kokoro.get_voices())}')
            self.sr = 24000

    def synth(self, text, speed, speaker=None):
        if self.lang == 'de':
            from piper import SynthesisConfig
            ids = self.piper.config.speaker_id_map or {}
            sid = ids.get(speaker, 0) if speaker else None
            cfg = SynthesisConfig(speaker_id=sid, length_scale=1.0 / speed, noise_scale=0.6, noise_w_scale=0.75)
            a = np.concatenate([c.audio_float_array for c in self.piper.synthesize(text, cfg)])
        else:
            gb = speaker[:1] == 'b' if speaker else self.gb
            a, self.sr = self.kokoro.create(text, voice=self.voice if speaker is None else speaker, speed=speed, lang='en-gb' if gb else 'en-us')
        sr = self.sr
        nz = np.where(np.abs(a) > np.abs(a).max() * .02)[0]
        if len(nz):
            a = a[max(0, nz[0] - int(.03 * sr)): nz[-1] + int(.08 * sr)]
        return a.astype(np.float32), sr


def write_wav(path, a, sr):
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())


def weight(word):
    """Rough spoken length of a word: letters, plus a pause after punctuation."""
    w = len(re.sub(r'[^\wÄÖÜäöüß]', '', word)) + 1
    if re.search(r'[.!?…]$', word): w += 4
    elif re.search(r'[,;:–-]$', word): w += 2
    if re.search(r'\d', word): w += 4   # digits are read as long words
    return w


def chunk(words):
    """Cut a line's words into subtitle chunks: ≤ MAX_WORDS, ≤ MAX_CHARS, break after punctuation."""
    out, cur = [], []
    for w in words:
        if cur and (len(' '.join(cur + [w])) > MAX_CHARS or len(cur) >= MAX_WORDS):
            out.append(cur); cur = []
        cur.append(w)
        if re.search(r'[.!?…,;:]$', w) and len(' '.join(cur)) >= 10:
            out.append(cur); cur = []
    if cur:
        if out and len(' '.join(cur)) < 8 and len(' '.join(out[-1] + cur)) <= MAX_CHARS + 6:
            out[-1] += cur
        else:
            out.append(cur)
    return out


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 2:
        print(__doc__); sys.exit(2)
    spec, out = json.load(open(args[0], encoding='utf-8')), args[1]
    if isinstance(spec, list):
        spec = {'lines': spec}
    os.makedirs(out, exist_ok=True)
    lang = spec.get('lang', 'en')
    if lang == 'en' and not spec.get('voice'):
        spec = {**HOUSE, **spec}
    eng = Engine(lang, spec.get('voice'))
    speed = float(spec.get('speed', 1.0))
    sr = eng.sr
    t = float(spec.get('lead', 0.25))
    track, lines, cues, words, dur = [], [], [], [], {}
    for i, L in enumerate(spec['lines']):
        lid = str(L.get('id', i + 1))
        a, _ = eng.synth(L.get('say', L['text']), float(L.get('speed', speed)), L.get('speaker'))
        write_wav(os.path.join(out, f'{lid}.wav'), a, sr)
        d = len(a) / sr; dur[lid] = round(d, 3)
        if 'at' in L:
            t = max(t, float(L['at']))
        t0, t1 = t, t + d
        track.append((int(round(t0 * sr)), a))
        lines.append({'id': lid, 'text': L['text'], 't0': round(t0, 3), 't1': round(t1, 3)})
        # word timing: spread the line's spoken time over its words by weight (text words, not "say" words)
        ws = L['text'].split()
        wt = [weight(w) for w in ws]; tot = sum(wt); acc = t0 + 0.04
        span = d - 0.12
        wtimes = []
        for w, k in zip(ws, wt):
            w0 = acc; acc += span * k / tot
            wtimes.append({'w': w, 't0': round(w0, 3), 't1': round(acc, 3), 'line': lid})
        base = len(words); words += wtimes
        k = 0
        for c in chunk(ws):
            c0, c1 = wtimes[k]['t0'], wtimes[k + len(c) - 1]['t1']
            cues.append({'t0': round(c0, 3), 't1': round(c1, 3), 'text': ' '.join(c), 'line': lid, 'w': base + k})
            k += len(c)
        t = t1 + float(L.get('pause', 0.3))
        print(f'{lid:>10}  {t0:6.2f}–{t1:6.2f}s  {L["text"]}')
    # hold each cue until the next one starts (no flicker), minimum 0.6 s on screen
    for j, c in enumerate(cues):
        nxt = cues[j + 1]['t0'] if j + 1 < len(cues) else c['t1'] + 0.6
        c['t1'] = round(nxt if nxt - c['t1'] <= 0.5 else min(nxt, max(c['t1'] + 0.25, c['t0'] + 0.6)), 3)
    total = t
    buf = np.zeros(int(total * sr) + sr, np.float32)
    for s0, a in track:
        buf[s0:s0 + len(a)] += a
    if spec.get('master') == 'epic':
        buf, sr = epic(buf, sr)
    write_wav(os.path.join(out, 'narration.wav'), buf, sr)
    json.dump(dur, open(os.path.join(out, 'dur.json'), 'w'), indent=1)
    for name, data in (('lines.json', lines), ('cues.json', cues), ('words.json', words)):
        json.dump(data, open(os.path.join(out, name), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(out, f'subtitles_{lang}.srt'), 'w', encoding='utf-8') as f:
        for j, c in enumerate(cues, 1):
            f.write(f"{j}\n{srt_time(c['t0'])} --> {srt_time(c['t1'])}\n{c['text']}\n\n")
    print(f'narration: {total:.2f} s, {len(lines)} lines, {len(cues)} subtitle cues -> {out}')
    if '--check' in sys.argv:
        sys.exit(subprocess.call([sys.executable, os.path.join(HERE, 'asr.py'), args[0], out]))


if __name__ == '__main__':
    main()
