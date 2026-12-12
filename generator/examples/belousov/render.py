import json, math, os, subprocess, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H, FPS = 1080, 1920, 30
N = json.load(open('/tmp/vt/out/lines.json')); WORDS = json.load(open('/tmp/vt/out/words.json'))
L = {l['id']: l for l in N}
TOTAL = 21.6
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fonts', 'SpaceGrotesk_700Bold.ttf')
fBig, fMid, fSm = ImageFont.truetype(F, 120), ImageFont.truetype(F, 64), ImageFont.truetype(F, 44)
BG = (13, 19, 38); RED = (220, 38, 60); BLUE = (40, 90, 255); WHITE = (255, 255, 255); ACC = (255, 176, 46)
cyc = [w for w in WORDS if w['line'] == 'cycle'][:4]
why = [w for w in WORDS if w['line'] == 'why']
def wt(word, line):
    return next(w['t0'] for w in WORDS if w['line'] == line and w['w'].startswith(word))
t_blue = wt('blau', 'why'); t_red = wt('rot', 'why'); t_ab = wt('ab', 'why'); t_zur = wt('zurück', 'why')

def mix(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)

def color_at(t):
    """0 = red, 1 = blue. Hook: slow natural oscillation; cycle: snaps on each spoken word; why: synced to blau/rot."""
    if t < cyc[0]['t0'] - 0.05:
        return 0.5 - 0.5 * math.cos(2 * math.pi * (t + 0.2) / 3.2)
    if t < cyc[-1]['t1']:
        n = sum(1 for w in cyc if t >= w['t0'] - 0.08)
        return (n - 1) % 2
    if t < L['why']['t0']:
        return 0.5 - 0.5 * math.cos(2 * math.pi * (t - cyc[-1]['t1']) / 2.4 + math.pi)
    if t < L['end']['t0']:
        if t < t_ab + 0.25: return 0.0
        if t < t_zur + 0.25: return ease((t - t_ab - 0.25) / 0.35)
        return 1 - ease((t - t_zur - 0.25) / 0.35)
    return 0.5 - 0.5 * math.cos(2 * math.pi * (t - L['end']['t0']) / 2.0)

smooth = {}
def col(t):
    # short smoothing so snaps look like a real (fast) colour front, not a cut
    ks = [color_at(t - d / FPS) for d in range(4)]
    return sum(ks) / len(ks)

def flask(d, cx, top, k, t):
    liquid = mix(RED, BLUE, k)
    # body: erlenmeyer
    neck_w, body_w, neck_h, body_h = 150, 560, 230, 520
    y0 = top; y1 = top + neck_h; y2 = y1 + body_h
    poly = [(cx - neck_w / 2, y0), (cx + neck_w / 2, y0), (cx + neck_w / 2, y1), (cx + body_w / 2, y2 - 40),
            (cx + body_w / 2 - 40, y2), (cx - body_w / 2 + 40, y2), (cx - body_w / 2, y2 - 40), (cx - neck_w / 2, y1)]
    # liquid fill up to level
    lvl = y1 + 120
    def xat(y):
        f = (y - y1) / (y2 - 40 - y1); return neck_w / 2 + (body_w / 2 - neck_w / 2) * f
    wob = 6 * math.sin(t * 2.3)
    liq = [(cx - xat(lvl), lvl + wob), (cx + xat(lvl), lvl - wob), (cx + body_w / 2, y2 - 40), (cx + body_w / 2 - 40, y2),
           (cx - body_w / 2 + 40, y2), (cx - body_w / 2, y2 - 40)]
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse((cx - 420, y1 - 60, cx + 420, y2 + 140), fill=liquid + (90,))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    return glow, poly, liq, liquid

def frame(t):
    im = Image.new('RGB', (W, H), BG)
    k = col(t)
    glow, poly, liq, liquid = flask(None, W // 2, 470, k, t)
    im.paste(glow, (0, 0), glow)
    d = ImageDraw.Draw(im, 'RGBA')
    d.polygon(liq, fill=liquid + (255,))
    # bubbles / shine
    for i in range(7):
        bx = W // 2 - 200 + (i * 67) % 400; by = 1190 - ((t * 60 + i * 97) % 380)
        if by > 840: d.ellipse((bx - 7, by - 7, bx + 7, by + 7), fill=(255, 255, 255, 70))
    d.line(poly + [poly[0]], fill=(230, 236, 255, 255), width=10, joint='curve')
    d.line([(W // 2 - 220, 1000), (W // 2 - 240, 1120)], fill=(255, 255, 255, 120), width=12)
    # big state label: ROT / BLAU, right on the flask
    name = 'ROT' if k < 0.5 else 'BLAU'
    tw = d.textlength(name, font=fBig)
    d.rounded_rectangle((W / 2 - tw / 2 - 40, 225, W / 2 + tw / 2 + 40, 375), 40, fill=liquid + (255,), outline=WHITE, width=5)
    d.text((W / 2, 300), name, font=fBig, fill=WHITE, anchor='mm')
    # trace of the colour over the last 6 s: the oscillation as a curve
    gx0, gx1, gy0, gy1 = 120, 960, 80, 190
    d.rounded_rectangle((gx0 - 20, gy0 - 20, gx1 + 20, gy1 + 20), 24, fill=(255, 255, 255, 18))
    pts = []
    for i in range(120):
        tt = t - 6 + 6 * i / 119
        if tt < 0: continue
        kk = col(tt); pts.append((gx0 + (gx1 - gx0) * i / 119, gy1 - (gy1 - gy0) * kk, kk))
    for a, b in zip(pts, pts[1:]):
        d.line([a[:2], b[:2]], fill=mix(RED, BLUE, b[2]) + (255,), width=8)
    if pts: d.ellipse((pts[-1][0] - 12, pts[-1][1] - 12, pts[-1][0] + 12, pts[-1][1] + 12), fill=WHITE)
    d.text((gx0, gy0 - 8), 'blau', font=fSm, fill=(150, 170, 255), anchor='lb')
    d.text((gx0, gy1 + 50), 'rot', font=fSm, fill=(255, 120, 130), anchor='lb')
    # hook tag
    if t < L['hook']['t1']:
        a = int(255 * ease(t / 0.3))
        d.text((W / 2, 425), 'von ganz allein!', font=fMid, fill=ACC + (a,), anchor='mm')
    # mechanism: iron ion with electron hopping off and back
    if L['why']['t0'] - 0.2 <= t < L['end']['t0']:
        a = int(255 * ease((t - L['why']['t0'] + 0.2) / 0.3))
        cx, cy = W // 2, 900
        state_blue = t >= t_ab + 0.25 and t < t_zur + 0.25
        ion = mix(RED, BLUE, k)
        d.ellipse((cx - 130, cy - 130, cx + 130, cy + 130), fill=ion + (a,), outline=WHITE + (a,), width=8)
        d.text((cx - 20, cy), 'Fe', font=fBig, fill=WHITE + (a,), anchor='mm')
        d.text((cx + 62, cy - 38), '3+' if state_blue else '2+', font=fSm, fill=WHITE + (a,), anchor='lm')
        # electron: leaves at "ab", comes back at "zurück"
        if t < t_ab: ex = 0
        elif t < t_zur: ex = ease((t - t_ab) / 0.5)
        else: ex = 1 - ease((t - t_zur) / 0.5)
        ang = t * 4
        r = 175 + 230 * ex
        exx, eyy = cx + r * math.cos(ang * (1 - ex)), cy + r * math.sin(ang * (1 - ex)) * (1 - ex) - 0 * ex
        d.ellipse((exx - 34, eyy - 34, exx + 34, eyy + 34), fill=ACC + (a,))
        d.text((exx - 4, eyy + 2), 'e', font=fSm, fill=BG + (a,), anchor='mm')
        d.text((exx + 14, eyy - 14), '-', font=fSm, fill=BG + (a,), anchor='mm')
    if t >= L['end']['t0']:
        a = int(255 * ease((t - L['end']['t0']) / 0.3))
        n = 1 + int((t - L['end']['t0']) / 2.0)
        d.text((W / 2, 425), f'Zyklus {n + 6}', font=fMid, fill=ACC + (a,), anchor='mm')
    return im

ff = sys.argv[1]
p = subprocess.Popen([ff, '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                      '-i', '/tmp/vt/mix.wav', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k',
                      '-shortest', '/tmp/vt/raw.mp4'], stdin=subprocess.PIPE)
for i in range(int(TOTAL * FPS)):
    p.stdin.write(frame(i / FPS).tobytes())
p.stdin.close(); p.wait()
