# clay3d: three.js look tests and the clay trial film (2026-12-25)

Trial for a richer look than Neon-Flat. Not used by the daily run yet; Philipp decides on the style first.

- `lib.js`: clay material (thumb dents, fingerprints, stop-motion "boil"), the `Jumper` figure with poses, 3D text,
  `Studio` (averages N passes with moving lights: soft shadows, sky occlusion, lens blur, anti-aliasing) and `printPass` (ink/riso looks).
- `world.js`: tower, net, trees, clouds. `film.js`: the ten shots of "They Dropped People to Test Time", timed to the voice (`T`).
- `look.js` (clay, riso, ink stills) and `paper.js` (papercut still).
- `freefall/`: narration script and sound effects.

Setup (paths are fixed to `/tmp/film/web`): copy the `.js`/`.html` files there, `npm i three@0.188.0 opentype.js`, link `three/` to the
package, copy `opentype.mjs` as `opentype.js`, copy three's `TTFLoader.js` as `ttf.js` with its CDN import pointed at `./opentype.js`
(the CDN is blocked in the cloud), and copy `generator/fonts/SpaceGrotesk_700Bold.ttf` as `font.ttf`.

Render: `node render.js FROM TO 12 900` writes 12 fps frames to `/tmp/film/f` and skips existing ones. Four processes side by side on
4 cores (no GPU) need about 12 minutes for a 40 s film. Stills: `bash stills.sh out.jpg 8 720 1.2 8.6 20.3`.
Then ffmpeg (12 fps in, 24 fps out) + `mix2.wav`, and `generator/burn_captions.py`.

## Ink comic look

The same film as a hand-inked comic: open the page with `style=ink`, or `node render.js FROM TO 1 1080 ink` (frames go to `/tmp/film/fi`).
Outlines come from normals and depth, hatching from the light, walls switch to the pastel palette `PAL` in `film.js`. A 40 s film
takes about 3 minutes with three processes. Burn captions with `--crf 28` (the fine lines make larger files).
