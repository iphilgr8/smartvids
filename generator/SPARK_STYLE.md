# Daily Spark house style: "Neon-Flat"

> Replaced on 2026-12-25 by the clay look (`generator/clay3d/README.md`). Neon-Flat is now only used for the quick proposal sketches in `channel/DAILY.md` A3.

Every Daily Spark Short uses this one look, whatever the rubric, so the channel is recognisable in the feed. Philipp chose it on 2026-12-13 (option A of three: Neon-Flat, Sticker, Chalk); reference frame `/mnt/project-files/zeichenstil/neon.jpg`, demo clip `/mnt/project-files/zeichenstil/neon-demo.mp4`. No other style, no Lemo-Opuscar library style, no three.js, no whiteboard, no ASCII.

Draw every frame with `generator/spark_style.py` (Pillow, 2x supersampled). Its docstring shows the API, `generator/examples/spark-style/demo.py` uses every building block once. Write your own shapes for the subject with `Canvas.shape()` / `circle()` / `blob()` / `detail()`, never a different renderer.

## The look in one sentence

Flat, friendly vector objects, one saturated fill each with a **lighter rim on the top-left edge** (light from top-left), **no outlines, no hard shadows**, soft **halos** in the object's own colour around the main subject, on a night-blue background (#0d1326) with a faint violet glow and small stars.

## Rules

1. **Background**: always `Canvas(seed=...)` with one seed per film (no flicker). A ground or second plane may use `BG2`. No photos, no textures, no gradients except the ones below.
2. **Objects**: `shape()` (flat fill + rim) for everything that matters; `halo=.4-.7` for the main subject and anything that shines. Inside details (craters, continents, stripes, organs) with `detail()`: flat, no outline, max 2 tones per object (`lighter()`/`darker()` of its fill). No outlines, no drop shadows, no strokes around shapes. Simple geometry, rounded, readable as a 360 px thumbnail.
3. **Colours**: only the palette in `spark_style.py` (BG, BG2, INK, CREAM, PINK, GOLD, TEAL, BLUE, GREEN, CORAL, VIOLET, SKIN, GREY, WHITE) and its lighter/darker mixes. Colour carries meaning: GOLD = the key number, heat, highlight; TEAL = water, cold, "correct"; PINK = danger, love, alarm. Where a colour change *is* the phenomenon, show the real colours.
4. **Soft light** only via halos and `glow()`: halos for the subject, `glow()` for the phenomenon itself (flash, heat, energy, light). No other blur, no lens flares.
5. **Text in the picture**: Space Grotesk 700 only. The scene's key number or word with `number()` (flat gold, pops in with `pop()`); short labels with `label()` (cream); in-scene tags with `tag()` (flat pill, e.g. TEAL with ink text). Arrows and lines with `arrow()`/`line()` in TEAL (or GOLD for the key path), round caps. Max ~4 words per label, max 2 labels at a time.
6. **Rubric badge**: `finish(rubric=..., rubric_color=...)`: pill at the top (y 282) for the whole film, never zoomed.
7. **Sparky** (the mascot, the brand spark with a face): in every film, at least in the hook (pops in, `wow`) and with the closing question (`think`); in between optional, small (r 70 to 100), at the edge, looking at the subject (`look`). Sparky never covers the phenomenon and never talks with a speech bubble: the narrator speaks.
8. **Motion**: everything enters with `pop()` (overshoot) or `ease_out()`, moves with `ease()`, arrows grow with `progress`. Camera only with `finish(camera=(cx, cy, zoom))`, zoom 1 to 1.6, eased, at most one camera move per sentence. Cuts between scenes are hard cuts or a 6-frame zoom punch; no fades, no wipes. 30 fps.
9. **Layout**: 1080×1920. Subject and labels between y 360 and 1250. Nothing important below y 1250 (captions at ≈1350, then Shorts title/buttons) or in the right 140 px.
10. **Captions**: `generator/burn_captions.py` (Space Grotesk 700, white, dark outline, spoken word in GOLD). Unchanged.
11. **End card**: `end_card(t)` for the last 2 s, unchanged every day.

## Check

On the contact sheet (step 3d), next to the phenomenon question, also ask: *would this frame pass as the same channel as `/mnt/project-files/zeichenstil/neon.jpg`?* If something has an outline or hard shadow, a colour is off-palette, or Sparky is missing, fix it.
