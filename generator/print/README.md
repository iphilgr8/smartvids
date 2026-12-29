# print: the look "Magazin-Druck" (halftone cut-outs on paper)

Philipp chose it on 2026-12-29 to replace the clay look (target audience 20 to 30). Three.js objects are printed as black halftone dots over one flat ink,
cut out with a white sticker edge, on flat colour fields with big Space Grotesk type. 12 poses per second. `example/` is the first film.

## Make a film

`D` is the film's own folder. Once per session: `. generator/setup.sh` and `sh generator/clay3d/setup.sh` (three.js and the font; both looks share them).

1. `$D/script.json`, then `$FUNKE_PY generator/narrate.py $D/script.json $D/voice --check`
2. `$FUNKE_PY generator/shorts_kit/music.py $D <slug>` writes `mix.wav` (needs `numba` in the venv). Optional: `$D/sfx.json`, then `$FUNKE_PY generator/clay3d/sfx.py $D` writes `mix2.wav`.
3. `$D/film.js`: one shot per narration line, see `example/film.js`. Import from `/kit/kit.js` and `/kit/objects.js`.
4. `node generator/print/render.js $D stills 1.2 8.6 20.3` writes `$D/stills.jpg`. Fix framing here.
5. `node generator/print/render.js $D` writes `final.mp4`, `poster.jpg`, `sheet.jpg`. About 20 s for a 22 s film. Captions and the end card (1.5 s) come by themselves; do not run `burn_captions.py`.

## The pieces

- `film({ id: w => { build objects; return t => { draw the whole page } } }, { captionY })`. `t` = seconds since the cut, `w('word', n)` = when that word is spoken. A shot starts 0.12 s before its line; a line without a shot stays in the shot before.
- Page: `paper(color)`, `field(x, y, w, h, color)`, `type(text, x, y, size, { color, align, a })`, `word(…, t, …)` (stamped on when t passes 0), `label(text, x, y, { size, bg, color, rot, t })`, `pen(points, k)` (line that draws itself), `ring(x, y, rx, ry)`.
- `cut(object, { x, y, size, rot, t, key, pitch, edge, cam })` prints a three.js object. It has to fit into radius 1.5 around its origin. Give a `key` whenever the object does not change between frames, and a new key for every changed state (`'glass' + level`): printing is the slow part.
- `ink(color, { tone, opacity, vertexColors })` is the only material: `color` = flat ink, `tone` = how light it is in the black dots (.9 few dots, .3 nearly black).
- `objects.js`: `apple({ left, right })`, `brain({ spots, seed, amount })`, `scanner()`, `glass({ level, liquid, marks })`. Add new objects there.

## Rules

- No cartoon figures and no googly eyes: things, body parts and hands carry the story.
- Colours `C.paper`, `C.ink`, `C.red`, `C.green`, `C.yellow`, `C.blue`; at most two strong ones per shot.
- Headline between y 160 and 500, objects between 470 and 1320, captions at 1455. Nothing important below 1540 or right of 1010 (YouTube buttons).
- The first frame already shows the object and a headline. Headlines say the point in 2 to 5 words and do not repeat the caption word for word.
- Small cut-outs (under 250 px): `pitch: 5, edge: 8`.
- Calm motion: things are put down once, then drift slightly. No shaking.
