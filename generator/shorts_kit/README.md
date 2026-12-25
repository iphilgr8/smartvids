# shorts_kit: fast film framework for Daily Spark Shorts

> Films are made with `generator/clay3d/` since 2026-12-25. Still used from here: `music.py`.

Built for the four "Denkweisen" Shorts (2026-12-18, ~2 min render each) and reused for every Short since the
4-5-per-day batch (2026-12-19). Neon-Flat via `generator/spark_style.py`, subtle motion (fades, small pops).

Per film, in its own folder `D=/tmp/funke/DATE/<slug>`:

1. `script.json` (format: `example/dreams.script.json`, see `generator/narrate.py`), then
   `$FUNKE_PY generator/narrate.py $D/script.json $D/voice --check` → `voice/narration.wav`, `lines.json`, `words.json`.
2. `$FUNKE_PY generator/shorts_kit/music.py $D <slug>` → `$D/mix.wav` (voice + quiet kalimba/harp bed, +2.4 s end card).
   Needs Lemo-Opuscar (`LIB`, default `~/lemo-opuscar`) and `numba` in the venv.
3. Copy `example/dreams.py` to `$D/film.py` and rewrite `frame(t)`: one drawing per spoken line
   (`ST.scene(t)`, `ST.s(id)`, `ST.word(id, 'word')` for word-exact timing, `since()` + `pop()` for gentle entrances).
   Stills to check: `SHORT_DIR=$D python3 $D/film.py 1.0 6.5 12` → `$D/still_*.jpg`.
4. Render: `SHORT_DIR=$D SHORT_RUBRIC="<rubricName>" SHORT_COLOR="<color>" python3 $D/film.py`
   → `final.mp4` (burned captions) and `sheet.jpg` (contact sheet, one frame every 2 s: look at it).

`base.py` also has shared drawings: `head()`, `bubble()`, `check()`, `cross()`, and a guard for tiny rects during pops.
