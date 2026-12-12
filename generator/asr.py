"""Hear-back check for the narration (Whisper small via sherpa-onnx, offline), English or German (script's "lang").

  python generator/asr.py script.json OUT_DIR [--threshold 0.8]

Transcribes every OUT_DIR/<id>.wav written by narrate.py and compares it with the line's text
(lower case, punctuation dropped, digits and number words both accepted). A line may carry "asr" in script.json:
the text Whisper is expected to hear, for names it always writes differently (e.g. "Belousov" heard as "Belausov").
Exit 0: all lines pass. 1: some line is below the threshold (re-word it, set "say", or slow it down). 2: could not run.
Model: ~/.local/funke-tts/sherpa-onnx-whisper-small (generator/setup.sh fetches it from the sherpa-onnx GitHub release).
"""
import sys, os, json, re, difflib, argparse
import numpy as np

MODELS = os.environ.get('FUNKE_TTS_MODELS', os.path.expanduser('~/.local/funke-tts'))
NUM_EN = {w: str(i) for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split())}
NUM_EN.update({'thirty': '30', 'forty': '40', 'fifty': '50', 'hundred': '100', 'thousand': '1000', 'million': '1000000', 'billion': '1000000000'})
NUM = {'null': '0', 'eins': '1', 'ein': '1', 'eine': '1', 'zwei': '2', 'drei': '3', 'vier': '4', 'fünf': '5', 'sechs': '6',
       'sieben': '7', 'acht': '8', 'neun': '9', 'zehn': '10', 'elf': '11', 'zwölf': '12', 'zwanzig': '20', 'dreißig': '30',
       'hundert': '100', 'tausend': '1000'}


def norm(s, lang):
    s = s.lower().replace('ß', 'ss')
    s = re.sub(r'[^\w\s]', ' ', s)
    table = NUM if lang == 'de' else NUM_EN
    return ' '.join(table.get(w, w) for w in s.split())


def recognizer(lang):
    import sherpa_onnx
    d = os.path.join(MODELS, 'sherpa-onnx-whisper-small')
    if not os.path.exists(os.path.join(d, 'small-encoder.int8.onnx')):
        print(f'asr.py: Whisper model missing in {d}; run . generator/setup.sh', file=sys.stderr); sys.exit(2)
    return sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=f'{d}/small-encoder.int8.onnx', decoder=f'{d}/small-decoder.int8.onnx', tokens=f'{d}/small-tokens.txt',
        language=lang, task='transcribe', num_threads=os.cpu_count() or 4)


def hear(rec, path):
    import soundfile as sf
    a, sr = sf.read(path, dtype='float32')
    if a.ndim > 1: a = a.mean(axis=1)
    if sr != 16000:
        from scipy.signal import resample_poly
        a = resample_poly(a, 16000, sr).astype(np.float32); sr = 16000
    pad = np.zeros(int(.6 * sr), np.float32)
    st = rec.create_stream(); st.accept_waveform(sr, np.concatenate([pad, a, pad])); rec.decode_stream(st)
    return st.result.text.strip()


def main():
    p = argparse.ArgumentParser(); p.add_argument('script'); p.add_argument('out')
    p.add_argument('--threshold', type=float, default=0.8); a = p.parse_args()
    spec = json.load(open(a.script, encoding='utf-8'))
    lines = spec['lines'] if isinstance(spec, dict) else spec
    lang = spec.get('lang', 'en') if isinstance(spec, dict) else 'en'
    rec = recognizer(lang); bad = 0; report = []
    for i, L in enumerate(lines):
        lid = str(L.get('id', i + 1))
        heard = hear(rec, os.path.join(a.out, f'{lid}.wav'))
        want = L.get('asr', L['text'])
        r = difflib.SequenceMatcher(None, norm(want, lang), norm(heard, lang)).ratio()
        ok = r >= a.threshold; bad += not ok
        report.append({'id': lid, 'ratio': round(r, 3), 'ok': ok, 'text': want, 'heard': heard})
        print(f"{'ok ' if ok else 'BAD'} {r:.2f} {lid}: {heard}")
    json.dump(report, open(os.path.join(a.out, 'asr.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('misheard lines:', bad)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
