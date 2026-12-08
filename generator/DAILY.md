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
  "style": "<slug>", "styleName": "<style name>", "title": "<German title, max 6 words>",
  "fact": "<2-3 German sentences: the fact and why it is so>" }
```

## 3. Make the film with Lemo-Opuscar

```sh
. generator/setup.sh      # ffmpeg 7+, the library in $LIB, and FUNKE_TTS=edge|espeak
```

Then follow `$LIB/AGENTS.md`, `$LIB/DIRECTOR.md`, `$LIB/TECHNIQUE.md` and `$LIB/styles/<style>/STYLE.md` as the director, with these fixed answers to its one round of questions (do not ask them):

- **Project folder**: `/tmp/funke/DATE` (outside the repo; never commit films).
- **Format**: vertical **1080×1920**, the style's own frame rate, **40 to 60 seconds**.
- **Language**: German. On-screen text in German.
- **Voice**: if `FUNKE_TTS=edge`, a German narrator with `$LIB/core/tts/tts_zh.py` and `--voice de-DE-ConradNeural` (or `de-DE-KatjaNeural` when it suits the film better), checked as the guide says. If `FUNKE_TTS=espeak`, make the film **without narration**: tell it with large on-screen German text, timed to the music.
- **Music**: original score from the core and music tiers (`pluck.py`, synthesis). Sample libraries from GitHub releases may be blocked: do without them.
- **No storyboard review**, no own material, no image generator: if the picked style is marked ✦, take the next style from `styleCandidates`.
- **Story**: hook in the first 3 seconds (a question or a startling image), then the mechanism, then the payoff. One fact, explained so it sticks.

Deliver `final.mp4` (H.264, yuv420p, AAC, `+faststart`). It must be **under 19 MB**: if it is bigger, re-encode with a higher CRF. Also export a poster frame `poster.jpg` (1080×1920, under 400 KB) from a strong moment.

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
