"""Burn the Funke house captions into a finished film (libass via ffmpeg 7+).

  python generator/burn_captions.py film.mp4 NARRATION_DIR out.mp4 [--y 1350] [--size 76] [--crf 20]

NARRATION_DIR is the folder narrate.py wrote (cues.json + words.json). Every subtitle chunk appears with a short pop,
the word being spoken lights up in the accent colour. House style: Space Grotesk 700, white, dark outline (#0d1326),
bottom edge of the text at y≈1350 of 1920 (above the YouTube Shorts buttons and title), accent #ffb02e.
Fonts: generator/fonts/ (Space Grotesk, OFL). Audio is loudness-normalised to -14 LUFS (YouTube target), AAC 160k; video is re-encoded H.264 yuv420p +faststart.

Use it as the last step when the page itself does not draw the captions. If a style draws its own captions in the
page (allowed when they follow the same rules: always on, large, readable without sound), skip this script.
"""
import sys, os, json, argparse, subprocess, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
WHITE, ACCENT, DARK = '&H00FFFFFF', '&H002EB0FF', '&H0026130D'


def ass_time(t):
    t = max(0.0, t); cs = int(round(t * 100)); h, cs = divmod(cs, 360000); m, cs = divmod(cs, 6000); s, cs = divmod(cs, 100)
    return f'{h}:{m:02}:{s:02}.{cs:02}'


def esc(s):
    return s.replace('\\', '\\\\').replace('{', '(').replace('}', ')')


def build_ass(cues, words, y, size, W=1080, H=1920):
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Space Grotesk,{size},{WHITE},{WHITE},{DARK},&H6026130D,-1,0,0,0,100,100,0,0,1,7,4,2,90,90,{H - y},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    for c in cues:
        toks = c['text'].split()
        ws = words[c['w']:c['w'] + len(toks)] if 'w' in c else []
        if len(ws) != len(toks):   # fall back to one plain event
            ev.append(f"Dialogue: 0,{ass_time(c['t0'])},{ass_time(c['t1'])},Cap,,0,0,0,,{esc(c['text'])}")
            continue
        for i, w in enumerate(ws):
            s = c['t0'] if i == 0 else w['t0']
            e = ws[i + 1]['t0'] if i + 1 < len(ws) else c['t1']
            if e <= s: continue
            parts = []
            for j, tok in enumerate(toks):
                parts.append(f'{{\\c{ACCENT}}}{esc(tok)}{{\\c{WHITE}}}' if j == i else esc(tok))
            pop = '{\\fscx86\\fscy86\\t(0,90,\\fscx100\\fscy100)}' if i == 0 else ''
            ev.append(f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Cap,,0,0,0,,{pop}{' '.join(parts)}")
    return head + '\n'.join(ev) + '\n'


def main():
    p = argparse.ArgumentParser(); p.add_argument('film'); p.add_argument('narr'); p.add_argument('out')
    p.add_argument('--y', type=int, default=1350); p.add_argument('--size', type=int, default=76)
    p.add_argument('--crf', type=int, default=20); a = p.parse_args()
    cues = json.load(open(os.path.join(a.narr, 'cues.json'), encoding='utf-8'))
    words = json.load(open(os.path.join(a.narr, 'words.json'), encoding='utf-8'))
    ass = os.path.join(a.narr, 'captions.ass')
    open(ass, 'w', encoding='utf-8').write(build_ass(cues, words, a.y, a.size))
    ff = shutil.which('ffmpeg') or 'ffmpeg'
    fonts = os.path.join(HERE, 'fonts')
    vf = f"ass={ass}:fontsdir={fonts}"
    cmd = [ff, '-y', '-v', 'error', '-i', a.film, '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', str(a.crf),
           '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', a.out]
    print(' '.join(cmd)); sys.exit(subprocess.call(cmd))


if __name__ == '__main__':
    main()
