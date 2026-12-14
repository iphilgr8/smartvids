"""Style demo for the Daily Spark "Neon-Flat" look: 8 s scene + 2 s end card, no voice.
  python generator/examples/spark-style/demo.py OUT_DIR   ->  OUT_DIR/demo.mp4 (+ frames)
Shows every building block of generator/spark_style.py once: objects, arrow, big number, tag, Sparky, camera, glow, end card."""
import sys, os, math, subprocess
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
from spark_style import *

FPS = 30; SCENE = 8.0; END = 2.0
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/spark-demo'


def earth(c, x, y, r):
    c.circle(x, y, r, BLUE, halo=.6)
    for i, (dx, dy, rr) in enumerate([(-.3, -.35, .35), (.35, .2, .45), (-.45, .45, .22)]):
        c.detail(blob_pts(x + dx * r, y + dy * r, rr * r, i), GREEN)


def moon(c, x, y, r):
    c.circle(x, y, r, GREY, halo=.5)
    for dx, dy, rr in [(-.3, -.25, .22), (.35, .3, .16), (.1, -.55, .11)]:
        c.detail(circle_pts(x + dx * r, y + dy * r, rr * r, 36), darker(GREY, .2))


def frame(i):
    t = i / FPS
    if t >= SCENE: return end_card(t - SCENE)
    c = Canvas(seed=7)
    mx = 760 + 70 * ease((t - 2.2) / 2.5); my = 540 - 30 * ease((t - 2.2) / 2.5)
    # orbit trail of where the Moon used to be
    if t > 2.2: c.line([(760, 540), (mx - 95, my + 10)], color=lighter(BG2, .2), width=6)
    earth(c, 320, 760, 200 * pop(t / .5))
    moon(c, mx, my, 85 * pop((t - .3) / .5))
    c.arrow(560, 680, 820, 560, progress=ease_out((t - 2.6) / .8))
    c.number('3.8 cm', 540, 1060, scale=pop((t - 3.4) / .5))
    if t > 3.8: c.label('farther away, every year', 540, 1160)
    if t > 4.6: c.tag('TIDES', 230, 470, TEAL)
    if 4.6 < t: c.glow(320, 560, 60, TEAL, .5 * ease((t - 4.6) / .4))
    mood = 'happy' if t < 1.8 else ('wow' if t < 5 else 'think')
    c.mascot(890, 900, 95 * pop((t - .8) / .5), t=t, mood=mood, look=(-1, -.4) if t > 2 else (0, 0))
    z = 1 + .25 * ease((t - 5.6) / 1.4)
    return c.finish(rubric='Space Monday', rubric_color='#7b6cff', camera=(560, 760, z))


def save(i):
    frame(i).save(f'{OUT}/f{i:04d}.png'); return i


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    n = int((SCENE + END) * FPS)
    with ProcessPoolExecutor(4) as ex: list(ex.map(save, range(n)))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{OUT}/f%04d.png',
                    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', f'{OUT}/demo.mp4'], check=True)
    print(f'{OUT}/demo.mp4')
