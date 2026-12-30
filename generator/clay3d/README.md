# clay3d: the Daily Spark house style "Knetfilm" (clay stop-motion, three.js)

Philipp chose it on 2026-12-25 after comparing full trial films. Reference: `example/` (rendered:
`/mnt/project-files/stilproben-3d/probevideo-knete.mp4`). Everything looks hand-made from clay: thumb dents, soft studio light, 12 poses per second.

## Make a film

`D` is the film's own folder, e.g. `/tmp/funke/DATE/1-slug`. Once per session: `. generator/setup.sh` and `sh generator/clay3d/setup.sh`.

1. `$D/script.json`, then `$FUNKE_PY generator/narrate.py $D/script.json $D/voice --check`
2. `$FUNKE_PY generator/shorts_kit/music.py $D <slug>` writes `mix.wav`. Optional sound effects: `$D/sfx.json` (see `example/sfx.json`), then `$FUNKE_PY generator/clay3d/sfx.py $D` writes `mix2.wav`, which the renderer prefers.
3. Plan first (Philipp, 2026-12-28): `$D/visual.md` with one line per shot: its job in the story, what happens in the picture, colour, cast. Then `$D/film.js`: one shot per narration line (below).
4. `node generator/clay3d/render.js $D stills 1.2 8.6 20.3` writes `$D/stills.jpg` (about 3 s per still). Fix framing here, before the full render. Then `node generator/clay3d/render.js $D check 1` (about 15 s): lists separate objects that are pushed into each other, with times. Fix every hit; also look at the stills for things that only seem to touch.
5. `node generator/clay3d/render.js $D` writes `final.mp4` (captions burned in), `poster.jpg` and `sheet.jpg`. About 12 minutes for 40 s on 4 cores, and it uses all cores: render one film at a time. Frames in `$D/f` are kept; after a fix delete only the changed ones (12 per second) and run it again.

## film.js

```js
import { film, V, clay, C, Jumper, ball, box, text, pop, ease, cyc, setCam, Q } from '/kit/kit.js';
await film({
  hook: (sc, w) => {                      // same id as in script.json; build the scene once
    cyc(sc, '#8d5bd6');                   // seamless backdrop
    const J = new Jumper(); sc.add(J.g);
    const at = w('dropped');              // when that word is spoken, in seconds of this shot
    return t => {                         // pose it for time t of this shot
      J.pose({ look: [0, .5], mouth: 'O', brow: 1 });
      setCam([0, 4, 14], [0, 2, 0], 35);  // position, target, vertical field of view
      return { center: V(0, 2, 0), range: 7, focus: 14 };
    };
  },
});
```

- A shot starts 0.15 s before its line. A line without a shot stays in the shot before. The end card comes by itself.
- Light settings returned by a shot: `key` (direction), `keyC`, `keyI`, `center` and `range` (shadow area, as small as possible), `focus` (camera distance of the sharp plane), `lens` (blur, 0.05 close to 0.14 far), `ex` (brightness).
- `lib.js`: `clay(color, {bump, scale, rough})`, `ball`, `box`, `rod`, `mesh`, `text(string, size, material)`, `Limb` (bendy arm), `Jumper({suit, helmet, skin, watch})` with `pose({arms, legs, look, mouth: 'o' | 'O' | 'smile', brow: 1 worried … -.95 neutral, eye, head})`, easing `pop`, `ease`, `eout`, `lerp`, `clamp`, seeded `rng`.
- `kit.js`: `cyc`, `wall`, `stopwatch`, `Led(width, '73')`, `FLAIL(t)`, `Q`, `setCam`. `world.js` as `W`: `tower`, `Net`, `tree`, `cloud`, `ground`.

## Story (plan it before building)

- One question carries the film. Open it in the hook and answer it only near the end. Link the shots with "but" and "so", not "and then": claim, clue, suspect, obstacle, twist, climax, quiet beat, meaning, callback to the hook.
- Give it a cast: someone who wants something, something in the way. Follow one small hero through the film.
- Keep directions the same in every shot (e.g. Sun below, Moon above). One idea per shot, one clear action on the key word.
- Let one shot be calm after the climax. The last image picks up the first one.

## Rules

- **Nothing passes through anything** (Philipp, 2026-12-28). Name each top-level object (`o.name = 'moon'`); `o.userData.ok = ['puff']` allows a contact that is meant (stuck in dust, held). Move paths around bodies, not through them.
- **Every object has its own clay** (Philipp, 2026-12-28): `film()` gives each mesh its own prints, and its surface changes only when it moves, on its own beat. What stands still stays still. This is automatic; never drive a shared wobble yourself.

- Keep the subject between y 150 and 1400 of 1920 (captions sit at 1420 to 1500, keep faces and labels out of there). Half the visible width is only `tan(fov/2) × distance × 0.56`: most first drafts are too wide.
- One bold clay colour per backdrop, changing from shot to shot. Key numbers and labels as big clay letters.
- The film's own objects and figures carry the story; the helmet and suit belong to the free-fall film, so give each film its own cast.
- Calm motion: small pops, one bigger accent per scene. No camera shake. No large flashing areas.
- Large backdrops that run past the camera (room walls, floor) use a plain `THREE.BoxGeometry`, not `box()`: the thin rounded edges of very long boxes leave stray white dashes in single frames.
- Every random choice uses `rng(seed)`; a frame must look the same whichever process renders it.

The ink comic, riso and papercut looks from the comparison are in commit 9d810af.
