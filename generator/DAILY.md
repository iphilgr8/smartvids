# Funke: the daily drop

You are the unattended daily run of **Funke** (repo `iphilgr8/smartvids`). Nobody is watching: never ask questions, never wait for answers, decide yourself. Your job is to make **one** short explainer film for today and put it into the Funke app.

App (Claude artifact): slug `d786e4c4-1acb-43b9-a4ac-c7e2492767cb`, https://claude.ai/artifact/Tcd7f2n3RQx8ShucBpVv9x.
Read and write its data with the `claude-artifacts` tools `db_get`, `db_list`, `db_write`, and upload with `upload_asset` (load them with ToolSearch first).

## 1. Is there work?

- Today's date: `TZ=Europe/Vienna date +%F` → `DATE`.
- `db_get` path `profile/main`. Missing → no interests yet: stop, nothing to do.
- `db_list` collection `drops`. If `drops/DATE` exists with `status` `ready`, stop. If it is `producing` and was written less than 3 hours ago, another run is on it: stop.
- Write `/tmp/profile.json` (the profile's `tops`, `subs`, `leaves`) and `/tmp/history.json` (one object per drop: `date`, `top`, `sub`, `leaf`, `style`, `reaction`, `title`).

## 2. Pick topic and style

```sh
node generator/pick.mjs /tmp/profile.json /tmp/history.json "$DATE" > /tmp/pick.json
```

It gives the leaf topic (e.g. *Schwarze Löcher*) and a fitting Lemo-Opuscar style. Within that leaf, choose **one concrete, surprising, true fact** that the history titles don't already cover, something a curious adult says "wow" to (not a definition). Check it with WebSearch and keep two good sources (https URLs).

Mark the day as in progress right away (`db_write`, op `set`, path `drops/DATE`):

```json
{ "date": "DATE", "status": "producing", "startedAt": "<ISO time>", "top": "...", "sub": "...", "leaf": "...",
  "style": "<slug>", "styleName": "<style name>", "title": "<English title, max 6 words>",
  "fact": "<2-3 English sentences: the fact and why it is so>" }
```

## 3. Make the film with Lemo-Opuscar

```sh
. generator/setup.sh      # ffmpeg 7+, the library in $LIB, the English voice (FUNKE_TTS=kokoro) and $FUNKE_PY
```

Then follow `$LIB/AGENTS.md`, `$LIB/DIRECTOR.md`, `$LIB/TECHNIQUE.md` and `$LIB/styles/<style>/STYLE.md` as the director, with these fixed answers to its one round of questions (do not ask them). Where this file and the library disagree, this file wins.

- **Project folder**: `/tmp/funke/DATE` (outside the repo; never commit films).
- **Format**: vertical **1080×1920** (YouTube Shorts), the style's own frame rate, **35 to 55 seconds**.
- **Language**: English (the channel is English for a larger audience). Voice, subtitles and all on-screen text in English.
- **Music**: original score from the core and music tiers (`pluck.py`, synthesis), quiet under the voice (voice ~10 dB above). Sample libraries from GitHub releases may be blocked: do without them.
- **No storyboard review**, no own material, no image generator: if the picked style is marked ✦, take the next style from `styleCandidates`.

### 3a. Show it, don't tell it (the most important rule)

A viewer with the sound off who never reads the description must understand the fact **from the picture alone**. The 2026-12-12 film (Belousov reaction) failed this: the colour change was only named in the text, never clearly shown.

Before writing any code, write `/tmp/funke/DATE/visual.md` with:
1. **The money shot**: one sentence describing the single image that *is* the phenomenon (e.g. "a flask, big and centred, snaps red → blue → red"). It fills at least a third of the frame and is on screen **within the first 2 seconds** and again in the payoff.
2. **Shot list**: one row per narration line: what the line says, and what *moves* on screen while it is said. Every claim has a visible action (a colour change, a counter, an arrow, a before/after split, a size comparison, a graph drawing itself). A line with no matching action gets cut or changed.
3. **Labels**: the key state is written large on the picture (`RED` / `BLUE`, `−273 °C`, `×1000`), not only in the subtitles. Show the change *while* the voice names it, synced to the word (use `words.json`).
4. **One idea per film**. No intro card, no logo sting, no "Heute lernen wir": the hook is the phenomenon itself.

The style is the look, never an excuse to hide the subject: in abstract styles (ASCII, whiteboard, diagrams) the phenomenon must still be drawn literally and in colour where colour is the point.

Reference: `generator/examples/belousov/` (22 s test film made with this pipeline: the flask, a RED/BLUE label, a live trace of the oscillation, and the electron hopping in sync with the words).

### 3b. Voice (always)

Every film has an English narrator. Write `/tmp/funke/DATE/script.json` (format in the header of `generator/narrate.py`): 6 to 10 short spoken sentences, conversational ("you"), max ~15 words each, hook sentence first. Spell numbers (and names the voice gets wrong) for the voice in `say` (keep digits in `text`, which the subtitles show).

```sh
$FUNKE_PY generator/narrate.py /tmp/funke/DATE/script.json /tmp/funke/DATE/voice --check
```

It writes `narration.wav` (already timed, mix it from t=0), `lines.json`, `cues.json`, `words.json` and `subtitles_en.srt`. `--check` transcribes each line with Whisper: re-word a line that fails (or add `asr` for a name Whisper always spells differently). Keep the channel's narrator "Der Erzähler" (Philipp, 2026-12-30: deep, lively US male with a cinematic master): leave `voice`, `speed` and `master` out of `script.json`, they are the default. Do not go back to `af_heart`. He speaks slower than the old voice, so write about 10 % fewer words. Set up dramatic beats with a `pause` of 0.5 to 0.8 s before the twist. Names: if Whisper writes a name differently but close, put its spelling in `asr`; a `say` with phonetic spelling usually sounds worse than Kokoro's own guess. **The voice leads the timeline**: build the cue map and every visual action from `lines.json` / `words.json`, not the other way round. If `FUNKE_TTS=none` (model download failed), make the film anyway with large on-screen text and say so in the summary.

### 3c. Subtitles (always burned in)

Many people watch without sound, so captions are always in the picture. House style (shared with the channel look): Space Grotesk 700, white with a dark outline (#0d1326), the spoken word highlighted in #ffb02e, bottom edge at y≈1350 of 1920 (above the Shorts buttons and title). Keep the money shot and labels above y≈1250 so captions never cover them.

Render the film without captions, mux voice + music, then:

```sh
$FUNKE_PY generator/burn_captions.py /tmp/funke/DATE/mixed.mp4 /tmp/funke/DATE/voice /tmp/funke/DATE/final.mp4
cp /tmp/funke/DATE/voice/subtitles_en.srt /tmp/funke/DATE/subtitles_en.srt   # uploaded to YouTube as the caption track
```

### 3d. Check before you deliver

Make a contact sheet (a frame every 2 s, scaled to 360 px wide, tiled) and look at it with the Read tool. Answer honestly: *with no sound and the subtitles covered, does the sheet alone show the phenomenon?* If not, fix the picture, not the text. Also check: captions readable and not covering the subject, no special glyphs rendered as boxes (draw superscripts like ²⁺ yourself if the font lacks them), loudness about −14 LUFS (burn_captions.py normalises it).

Deliver `final.mp4` (H.264, yuv420p, AAC, `+faststart`). It must be **under 19 MB**: if it is bigger, re-encode with a higher CRF. Also export a poster frame `poster.jpg` (1080×1920, under 400 KB) from the money shot.

Budget: about 60 minutes. If production fails and cannot be fixed within that, go to step 5.

## 4. Publish into the app

- `upload_asset` slug above, files `final.mp4` (name `DATE.mp4`) and `poster.jpg` (name `DATE.jpg`). Keep each `opaque_id`.
- `db_get` `drops/DATE` for its version, then `db_write` op `update` with `ifVersion`:
  `{ "status": "ready", "video": "<mp4 opaque_id>", "poster": "<jpg opaque_id>", "durationSec": <n>, "sources": [{"title": "...", "url": "https://..."}], "readyAt": "<ISO time>" }`

## 5. If it failed

`db_write` op `update` on `drops/DATE`: `{ "status": "failed", "error": "<one line>" }`. End with a short summary of what broke, so the next run (or Philipp) can fix it.

## Never

- Change anything in the repo except, if a tool needs it, a fix to `generator/` on branch `claude/funke-daily-fix` with a pull request.
- Touch `profile/main` or other days' drops (only `drops/DATE`).
- Make more than one film per day.
