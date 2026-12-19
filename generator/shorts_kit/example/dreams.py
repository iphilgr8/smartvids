import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))  # generator/shorts_kit
from base import *
D = os.environ.get('SHORT_DIR', '/tmp/sh/dreams')
ST = Story(D)
SEED = 21

def sleeper(c, t):
    c.ellipse(540, 1035, 260, 70, GREY)                       # pillow
    c.rect(170, 1110, 910, 1260, BLUE, radius=60)             # blanket
    c.detail([(170, 1150), (910, 1150), (910, 1168), (170, 1168)], lighter(BLUE, .2))
    head(c, 540, 1000, 115, eyes='closed', mouth='flat')
    # z z z
    for k in range(3):
        ph = (t * .5 + k / 3) % 1
        if ph < .8:
            c.label('z', 700 + 40 * k + 30 * ph, 900 - 90 * ph - 30 * k, 40 + 10 * k, lighter(VIOLET, .4))

def eye_icon(c, x, y, s, look):
    c.ellipse(x, y, 110 * s, 62 * s, WHITE)
    c.circle(x + look * 55 * s, y, 34 * s, BLUE, rim=False); c.circle(x + look * 55 * s, y, 16 * s, INK, rim=False)

def moon(c, x, y, r):
    c.circle(x, y, r, lighter(GOLD, .5), halo=.5); c.circle(x + r * .45, y - r * .3, r * .85, lighter(BG2, .15), rim=False)

def frame(t):
    if t >= ST.END: return end_card(t - ST.END)
    c = Canvas(seed=SEED); sc = ST.scene(t)
    bub = sc not in ('answer', 'labs', 'q')
    sleeper(c, t)
    if bub:
        bubble(c, 540, 585, 330, 200, tail=(560, 870), scale=pop(since(t, .2, .5)))
    if sc == 'hook':
        if t > .9:
            k = pop(since(t, .9))
            ans = t > ST.word('hook', 'answered') + .1
            c.number('8 − 6 = ' + ('2' if ans else '?'), 540, 600, CREAM if not ans else GOLD, 120, k)
            if ans: check(c, 790, 690, 50 * pop(since(t, ST.word('hook', 'answered') + .1)))
        c.mascot(850, 960, 80 * pop(since(t, 1.2)), t=t, mood='wow', look=(-1, -.5))
    elif sc == 'lucid':
        t0 = ST.s('lucid'); moon(c, 430, 560, 80 * pop(since(t, t0)))
        for i, (x, y) in enumerate([(620, 480), (700, 600), (580, 680), (760, 520)]):
            k = pop(since(t, t0 + .2 + .12 * i))
            if k > .05: c.shape(spark_pts(x, y, 22 * k), GOLD, rim=False)
        c.tag('LUCID DREAM', 540, 340 + 0, PINK, WHITE) if False else None
        if t > t0 + .9: c.tag('I KNOW I\'M DREAMING', 540, 838, PINK, WHITE, 36)
    elif sc in ('code', 'para'):
        t0 = ST.s('code'); look = math.sin((t - t0) * 2.6) if t > t0 + 1 else 0
        eye_icon(c, 540, 590, pop(since(t, t0)), look)
        if sc == 'code':
            c.arrow(380, 590, 250, 590, progress=ease_out(since(t, t0 + .6, .5)))
            c.arrow(700, 590, 830, 590, progress=ease_out(since(t, t0 + .6, .5)))
            if t > t0 + 1.6: c.tag('EYES = ANSWER', 540, 838, TEAL, INK, 38)
        else:
            t1 = ST.s('para')
            if t > t1 + .3: c.tag('BODY: FROZEN', 540, 1185, PINK, WHITE, 36)
            if t > ST.word('para', 'eyes') - .1: c.tag('EYES: MOVE', 540, 838, TEAL, INK, 38)
    elif sc == 'ask':
        t0 = ST.s('ask')
        c.number('8 − 6 = ?', 540, 600, CREAM, 120, pop(since(t, t0 + .2)))
        for i in range(3):   # sound waves coming in from above-left
            ph = ((t - t0) * .9 + i / 3) % 1
            r = 40 + 120 * ph
            c.d.arc(((170 - r) * 2, (360 - r) * 2, (170 + r) * 2, (360 + r) * 2), 0, 90, fill=lighter(TEAL, .2), width=12)
    elif sc == 'answer':
        t0 = ST.s('answer')
        c.rect(120, 400, 960, 820, darker(BG2, .1), radius=40)
        c.label('EYE MOVEMENTS', 540, 450, 34, lighter(TEAL, .3))
        ts = [ST.word('answer', 'left', 0), ST.word('answer', 'right', 0), ST.word('answer', 'left', 1), ST.word('answer', 'right', 1)]
        def sig(x):
            v = 0
            for j, tw in enumerate(ts):
                d = x - tw; v += (1 if j % 2 == 0 else -1) * math.exp(-(d / .14) ** 2)
            return v
        x0, x1 = 160, 920; ta, tb = t0 - .2, ST.e('answer') + .2
        now = clamp((t - ta) / (tb - ta))
        pts = [(x0 + (x1 - x0) * u / 200, 640 - 130 * sig(ta + (tb - ta) * u / 200)) for u in range(int(200 * now) + 1)]
        if len(pts) > 1: c.line(pts, TEAL, 9)
        c.label('LEFT', 200, 500, 30, CREAM, 'lm'); c.label('RIGHT', 200, 780, 30, CREAM, 'lm')
        tw = ST.word('answer', 'two')
        if t > tw - .1:
            c.glow(800, 640, 90, GOLD, .5 * ease(since(t, tw - .1, .3)))
            c.number('2', 800, 640, GOLD, 200, pop(since(t, tw - .1)))
        elif t > ts[1] + .1:
            c.number('1', 800, 640, CREAM, 120, pop(since(t, ts[1] + .1))) if t < ts[3] else c.number('2', 800, 640, CREAM, 120)
    elif sc == 'labs':
        t0 = ST.s('labs')
        for i, (nm, x, y) in enumerate([('USA', 330, 480), ('FRANCE', 750, 480), ('GERMANY', 330, 680), ('NETHERLANDS', 750, 680)]):
            tw = t0 - .1 + .55 * i
            if t > tw:
                c.tag(nm, x, y, VIOLET, WHITE, 40); check(c, x, y + 85, 40 * pop(since(t, tw + .2)))
    elif sc == 'paper':
        t0 = ST.s('paper')
        c.rect(160, 470, 360, 640, GREY, radius=18); c.rect(180, 490, 340, 610, darker(BG2, .1), radius=10, rim=False)
        c.line([(190, 560), (220, 540), (250, 580), (280, 530), (320, 560)], TEAL, 6)
        c.rect(230, 640, 290, 680, GREY, radius=8, rim=False)
        moon(c, 680, 590, 70)
        c.arrow(400, 545, 560, 545, GOLD, progress=ease_out(since(t, t0 + .3, .5)))
        c.arrow(560, 640, 400, 640, GOLD, progress=ease_out(since(t, t0 + 1.0, .5)))
        if t > t0 + .4: c.tag('Current Biology · 2021', 540, 838, GOLD, INK, 36)
    elif sc == 'sky':
        t0 = ST.s('sky')
        c.ellipse(450, 700, 190, 60, darker(GREEN, .2), rim=False); c.ellipse(650, 715, 170, 50, GREEN, rim=False)
        moon(c, 700, 500, 45)
        for i in range(3):
            ph = ((t - t0) * .8 + i / 3) % 1; r = 30 + 110 * ph
            c.d.arc(((540 - r) * 2, (420 - r) * 2, (540 + r) * 2, (420 + r) * 2), 40, 140, fill=lighter(TEAL, .2), width=12)
        if t > t0 + .8: c.tag('8 − 6 ?', 400, 520, TEAL, INK, 36)
        if t > ST.word('sky', 'voice') - .1: c.label('a voice from outside', 540, 838, 40, CREAM)
    elif sc == 'q':
        t0 = ST.s('q')
        c.mascot(540, 600, 130 * pop(since(t, t0)), t=t, mood='think', look=(0, 1))
        if t > t0 + .5: c.number('?', 760, 480, GOLD, 140, pop(since(t, t0 + .5)))
    return c.finish(rubric=RUB, rubric_color=RUBC)

if __name__ == '__main__':
    if len(sys.argv) > 1:
        for x in sys.argv[1:]: frame(float(x)).resize((540, 960)).save(f'{D}/still_{x}.jpg')
    else: render(ST, frame, 'dreams')
