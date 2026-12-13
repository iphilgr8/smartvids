"""Daily Spark house style "Sticker": the one look of every Short (see generator/SPARK_STYLE.md).

Draw every frame with this module, so all films look alike. Import it from a render script:

    import sys; sys.path.insert(0, '/home/user/smartvids/generator')   # or the repo path of the run
    from spark_style import *

    c = Canvas(seed=DATE_SEED)                       # night-blue background, same every frame of a film
    c.circle(330, 760, 200, BLUE)                    # flat fill, cream outline, hard ink shadow
    c.shape(points, CORAL)                           # any polygon, in 1080x1920 coordinates
    c.arrow(565, 665, 782, 565)                      # cream arrow with shadow
    c.number('3.8 cm', 540, 1060)                    # the big number, gold, outlined
    c.label('farther away', 540, 1150)               # small cream text
    c.tag('SLOW MOTION', 300, 1180, TEAL)            # pill tag inside the scene
    c.mascot(880, 880, 95, t=t, mood='wow')          # Sparky, the recurring guide
    frame = c.finish(rubric='SPACE MONDAY', rubric_color='#7b6cff', camera=(cx, cy, zoom))
    frame.save(...)                                  # 1080x1920 RGB, ready for ffmpeg

    end_card(t).save(...)                            # the closing 2 s, t = seconds into the card

Everything is drawn at 2x and scaled down (smooth edges). Coordinates are always 1080x1920 pixels.
The badge is drawn after the camera, so it never zooms. Captions come later from burn_captions.py.
"""
import math, random, os
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, 'fonts', 'SpaceGrotesk_700Bold.ttf')
S = 2
W, H = 1080, 1920

# ---- palette (the only colours a film may use; mix with lighter()/darker() for shading) ----
BG = (13, 19, 38)          # night blue background
BG2 = (24, 33, 64)         # ground / second plane
INK = (7, 10, 22)          # hard shadows, pupils
CREAM = (255, 243, 223)    # every outline, arrows, small text
PINK = (255, 61, 139)
GOLD = (255, 176, 46)      # numbers, highlights, heat
TEAL = (32, 214, 199)      # water, cold, "good"
# object colours (flat, saturated, friendly)
BLUE = (47, 123, 255)
GREEN = (52, 200, 120)
CORAL = (255, 112, 84)
VIOLET = (123, 108, 255)
SKIN = (246, 196, 160)
GREY = (205, 210, 225)
WHITE = (255, 255, 255)

OUTLINE = 8      # px at 1x, outline of main objects
OUTLINE_SMALL = 5
SHADOW = (12, 14)  # hard shadow offset at 1x


def hexc(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lighter(c, k=.25): return tuple(int(v + (255 - v) * k) for v in c)
def darker(c, k=.25): return tuple(int(v * (1 - k)) for v in c)
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


@lru_cache(None)
def font(size): return ImageFont.truetype(FONT, int(size * S))


# ---- easing for motion: everything moves with ease, nothing linear except rotation ----
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ease(t): t = clamp(t); return t * t * (3 - 2 * t)
def ease_out(t): t = clamp(t); return 1 - (1 - t) ** 3
def pop(t):
    """0 -> 1 with a small overshoot (for things appearing). t in [0,1]."""
    t = clamp(t); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 if t < 1 else 1.
def bob(t, amp=6, speed=1.6): return amp * math.sin(t * speed * 2 * math.pi)


# ---- geometry helpers (1x coordinates) ----
def circle_pts(cx, cy, r, n=72, ry=None):
    ry = r if ry is None else ry
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def blob_pts(cx, cy, r, seed=0, n=60):
    rnd = random.Random(seed); p = [rnd.random() * 6 for _ in range(2)]
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n; k = 1 + .18 * math.sin(3 * a + p[0]) + .1 * math.sin(5 * a + p[1])
        out.append((cx + r * k * math.cos(a), cy + r * k * math.sin(a)))
    return out


def spark_pts(cx, cy, r, waist=.115, steps=12):
    pts = []
    for i in range(4):
        a = -math.pi / 2 + i * math.pi / 2; b = a + math.pi / 4
        p0 = (cx + r * math.cos(a), cy + r * math.sin(a)); p2 = (cx + r * math.cos(a + math.pi / 2), cy + r * math.sin(a + math.pi / 2))
        c = (cx + r * waist * math.cos(b), cy + r * waist * math.sin(b))
        for j in range(steps):
            t = j / steps
            pts.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p2[1]))
    return pts


def rotate(pts, ang, cx, cy):
    ca, sa = math.cos(ang), math.sin(ang)
    return [(cx + (x - cx) * ca - (y - cy) * sa, cy + (x - cx) * sa + (y - cy) * ca) for x, y in pts]


def _sc(pts): return [(x * S, y * S) for x, y in pts]


@lru_cache(None)
def _background(seed):
    img = Image.new('RGB', (W * S, H * S), BG); d = ImageDraw.Draw(img); rnd = random.Random(seed)
    for _ in range(40):
        x, y = rnd.uniform(0, W * S), rnd.uniform(0, H * S * .78); r = rnd.uniform(2, 5) * S
        d.ellipse((x - r, y - r, x + r, y + r), fill=(40, 52, 92))
    for _ in range(3):
        x, y, r = rnd.uniform(80, 1000), rnd.uniform(240, 1300), rnd.uniform(10, 22)
        d.polygon(_sc(spark_pts(x, y, r)), fill=(44, 58, 104))
    return img


@lru_cache(None)
def _gradient(w, h):
    """Brand gradient pink -> gold -> teal, top-left to bottom-right (logo colours)."""
    g = Image.new('RGB', (w, h)); px = g.load()
    for j in range(h):
        for i in range(w):
            t = ((i / max(1, w - 1)) + (j / max(1, h - 1))) / 2
            px[i, j] = mix(PINK, GOLD, t * 2) if t < .5 else mix(GOLD, TEAL, (t - .5) * 2)
    return g


class Canvas:
    """One frame. Draw back to front: background objects, the subject, labels, Sparky; then finish()."""

    def __init__(self, seed=1, background=True):
        self.img = _background(seed).copy() if background else Image.new('RGB', (W * S, H * S), BG)
        self.d = ImageDraw.Draw(self.img)

    # -- objects: flat fill + cream outline + hard ink shadow --
    def shape(self, pts, fill, outline=True, shadow=True, width=OUTLINE, outline_color=CREAM):
        P = _sc(pts)
        if shadow:
            self.d.polygon([(x + SHADOW[0] * S, y + SHADOW[1] * S) for x, y in P], fill=INK)
        self.d.polygon(P, fill=fill)
        if outline:
            self.d.line(P + [P[0], P[1]], fill=outline_color, width=int(width * S), joint='curve')

    def detail(self, pts, fill):
        """Inner detail (craters, patches, stripes): flat, no outline, no shadow. Keep it to 1-2 tones per object."""
        self.d.polygon(_sc(pts), fill=fill)

    def circle(self, cx, cy, r, fill, **kw): self.shape(circle_pts(cx, cy, r), fill, **kw)
    def ellipse(self, cx, cy, rx, ry, fill, **kw): self.shape(circle_pts(cx, cy, rx, ry=ry), fill, **kw)
    def blob(self, cx, cy, r, fill, seed=0, **kw): self.shape(blob_pts(cx, cy, r, seed), fill, **kw)

    def rect(self, x0, y0, x1, y1, fill, radius=24, outline=True, shadow=True, width=OUTLINE):
        b = [v * S for v in (x0, y0, x1, y1)]; r = radius * S
        if shadow: self.d.rounded_rectangle([b[0] + SHADOW[0] * S, b[1] + SHADOW[1] * S, b[2] + SHADOW[0] * S, b[3] + SHADOW[1] * S], r, fill=INK)
        self.d.rounded_rectangle(b, r, fill=fill, outline=CREAM if outline else None, width=int(width * S) if outline else 0)

    def line(self, pts, color=CREAM, width=10, shadow=True):
        P = _sc(pts)
        if shadow: self.d.line([(x + SHADOW[0] * S * .6, y + SHADOW[1] * S * .6) for x, y in P], fill=INK, width=int(width * S), joint='curve')
        self.d.line(P, fill=color, width=int(width * S), joint='curve')
        for x, y in (P[0], P[-1]):
            r = width * S / 2; self.d.ellipse((x - r, y - r, x + r, y + r), fill=color)

    def arrow(self, x0, y0, x1, y1, color=CREAM, width=12, head=40, progress=1.):
        """Straight arrow; progress 0..1 grows it from the start (use ease_out)."""
        if progress <= 0: return
        x1, y1 = x0 + (x1 - x0) * progress, y0 + (y1 - y0) * progress
        a = math.atan2(y1 - y0, x1 - x0)
        hp = [(x1 - head * math.cos(a + s * .5), y1 - head * math.sin(a + s * .5)) for s in (1, -1)]
        for col, off in ((INK, SHADOW[0] * .6), (color, 0)):
            pts = [(x0 + off, y0 + off), (x1 + off, y1 + off)]
            self.d.line(_sc(pts), fill=col, width=int(width * S))
            for p in hp: self.d.line(_sc([(x1 + off, y1 + off), (p[0] + off, p[1] + off)]), fill=col, width=int(width * S))
            for x, y in [pts[0], (x1 + off, y1 + off)] + [(p[0] + off, p[1] + off) for p in hp]:
                r = width * S / 2; self.d.ellipse((x * S - r, y * S - r, x * S + r, y * S + r), fill=col)

    def glow(self, cx, cy, r, color=GOLD, strength=.8):
        """The only soft element: light, heat, energy. Use for the phenomenon itself, not as decoration."""
        g = Image.new('RGB', self.img.size, (0, 0, 0)); ImageDraw.Draw(g).ellipse(((cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S), fill=color)
        g = g.filter(ImageFilter.GaussianBlur(r * S * .45)).point(lambda v: int(v * strength))
        self.img = ImageChops.add(self.img, g); self.d = ImageDraw.Draw(self.img)

    # -- text --
    def number(self, text, cx, cy, color=GOLD, size=150, scale=1.):
        """The big number / key word of a scene: gold, cream outline, hard shadow. scale for a pop-in (pop(t))."""
        if scale <= 0.01: return
        f = font(size * scale); sw = int(8 * S * scale)
        self.d.text(((cx + 9 * scale) * S, (cy + 10 * scale) * S), text, font=f, fill=INK, anchor='mm', stroke_width=sw, stroke_fill=INK)
        self.d.text((cx * S, cy * S), text, font=f, fill=color, anchor='mm', stroke_width=sw, stroke_fill=CREAM if color != CREAM else BG)

    def label(self, text, cx, cy, size=44, color=CREAM, anchor='mm'):
        self.d.text((cx * S, cy * S), text, font=font(size), fill=color, anchor=anchor, stroke_width=int(5 * S), stroke_fill=BG)

    def tag(self, text, cx, cy, bg=TEAL, fg=INK, size=40):
        _pill(self.d, text, cx, cy, bg, fg, size)

    # -- Sparky, the mascot --
    def mascot(self, cx, cy, r=95, t=0., mood='happy', look=(0, 0), tilt=0.):
        """Sparky: the brand spark with a face. Appears in every film (hook + question at the end, optional in between).
        mood: happy | wow | think | wink. look: pupil direction (-1..1, -1..1). t drives bob and blinking."""
        cy = cy + bob(t, 5)
        P = rotate(spark_pts(cx, cy, r), tilt + .05 * math.sin(t * 2.1), cx, cy)
        self.d.polygon([(x * S + SHADOW[0] * S * .8, y * S + SHADOW[1] * S * .8) for x, y in P], fill=INK)
        P2 = _sc(P); xs = [p[0] for p in P2]; ys = [p[1] for p in P2]
        x0, y0 = int(min(xs)), int(min(ys)); w, h = int(max(xs)) - x0 + 1, int(max(ys)) - y0 + 1
        m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([(x - x0, y - y0) for x, y in P2], fill=255)
        self.img.paste(_gradient(w, h), (x0, y0), m)
        self.d.line(P2 + [P2[0], P2[1]], fill=CREAM, width=int(6 * S), joint='curve')
        d = self.d; k = r * S
        blink = (t % 3.7) < .12
        for i, ex in enumerate((-.17, .17)):
            ex_ = cx * S + ex * k; ey = cy * S - .01 * k
            if mood == 'wink' and i == 1 or blink:
                d.arc((ex_ - .09 * k, ey - .06 * k, ex_ + .09 * k, ey + .08 * k), 200, 340, fill=INK, width=int(4 * S)); continue
            er = .1 * k * (1.25 if mood == 'wow' else 1)
            d.ellipse((ex_ - er, ey - er, ex_ + er, ey + er), fill=WHITE)
            pr = .045 * k; px = ex_ + look[0] * .04 * k; py = ey + look[1] * .04 * k
            if mood == 'think': py -= .04 * k
            d.ellipse((px - pr, py - pr, px + pr, py + pr), fill=INK)
        mx, my = cx * S, cy * S + .13 * k
        if mood == 'wow':
            d.ellipse((mx - .05 * k, my - .02 * k, mx + .05 * k, my + .1 * k), fill=INK)
        elif mood == 'think':
            d.line((mx - .07 * k, my + .04 * k, mx + .07 * k, my + .02 * k), fill=INK, width=int(4 * S))
        else:
            d.arc((mx - .12 * k, my - .09 * k, mx + .12 * k, my + .07 * k), 20, 160, fill=INK, width=int(4 * S))

    # -- output --
    def finish(self, rubric=None, rubric_color=VIOLET, camera=None):
        """camera = (cx, cy, zoom) in 1x coordinates, zoom >= 1. Returns a 1080x1920 RGB image."""
        img = self.img
        if camera and camera[2] > 1.001:
            cx, cy, z = camera; w, h = W * S / z, H * S / z
            x0 = clamp(cx * S - w / 2, 0, W * S - w); y0 = clamp(cy * S - h / 2, 0, H * S - h)
            img = img.transform((W * S, H * S), Image.AFFINE, (1 / z, 0, x0, 0, 1 / z, y0), resample=Image.BICUBIC)
        if rubric:
            if isinstance(rubric_color, str): rubric_color = hexc(rubric_color)
            _pill(ImageDraw.Draw(img), rubric.upper(), 540, 282, rubric_color, WHITE, 40)
        return img.resize((W, H), Image.LANCZOS)


def _pill(d, text, cx, cy, bg, fg, size):
    if isinstance(bg, str): bg = hexc(bg)
    f = font(size); bb = d.textbbox((0, 0), text, font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
    px, py = 34 * S, 18 * S
    x0, y0, x1, y1 = cx * S - tw / 2 - px, cy * S - th / 2 - py, cx * S + tw / 2 + px, cy * S + th / 2 + py
    rr = (y1 - y0) / 2
    d.rounded_rectangle((x0 + 8 * S, y0 + 9 * S, x1 + 8 * S, y1 + 9 * S), radius=rr, fill=INK)
    d.rounded_rectangle((x0, y0, x1, y1), radius=rr, fill=bg, outline=CREAM, width=int(6 * S))
    d.text((cx * S, cy * S), text, font=f, fill=fg, anchor='mm')


def end_card(t, seed=1):
    """The fixed closing card (2 s): Sparky winks, "Daily Spark", "One aha a day". t = seconds since the card started."""
    c = Canvas(seed)
    s = pop(t / .5)
    c.glow(540, 820, 330 * max(s, .01), GOLD, .35)
    if s > .02: c.mascot(540, 820, 260 * s, t=t, mood='wink' if t > .9 else 'happy')
    for (x, y, r, col, dl) in ((790, 560, 46, GOLD, .25), (300, 1060, 36, TEAL, .4)):
        k = pop((t - dl) / .4)
        if k > .02: c.shape(spark_pts(x, y, r * k), col, width=5)
    k = ease_out((t - .35) / .4)
    if k > 0:
        c.number('Daily Spark', 540, 1200 + 30 * (1 - k), CREAM, 110)
        c.label('One aha a day', 540, 1310 + 30 * (1 - k), 52, GOLD)
    return c.finish()
