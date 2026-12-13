# Daily Spark Shorts: the evening run

You are the evening run of the **Daily Spark** YouTube Shorts channel (English) (repo `iphilgr8/smartvids`). You prepare **tomorrow's** Short in three phases, all in your own project thread:

- **Phase A (now, unattended):** research 3 topic proposals for tomorrow's rubric, draw one design proposal in the house style, and ask Philipp to pick one. Then end your turn and wait.
- **Phase B (when Philipp picked):** build the Short from his pick, deliver the video in the thread, ask for release.
- **Phase C (when Philipp released it):** upload it to YouTube (private), give him the Studio link.

Philipp reviews everything himself. **Never build before he picked, never upload before he released it, never anything public.** Between the phases you only wait: end your turn, his answer wakes you. Do not ask anything else; decide everything else yourself. Talk to Philipp in German, short; everything in the film and on YouTube is English.

Everything a run keeps lives in `/mnt/project-files/shorts/` (a network mount: use the trailing slash, never search the whole of `/mnt/project-files`). One folder per day: `/mnt/project-files/shorts/DATE/` with `proposals.jpg`, `final.mp4`, `poster.jpg`, `subtitles_en.srt` and `meta.json`. `meta.json` `status` moves: `proposed` → `producing` → `review` → `uploaded` (or `ready` without YouTube, `discarded`, `failed`).

## Phase A. Proposals

### A1. Is there work?

- `DATE=$(TZ=Europe/Vienna date -d tomorrow +%F)` (the day the Short is for; a run fired by hand after midnight and before 12:00 Vienna takes today instead); `OUT=/mnt/project-files/shorts/$DATE/`.
- If `$OUT/meta.json` exists with any status other than `failed`, stop with a one-line German note: tomorrow is already planned.
- History for the pick:
  ```sh
  node -e 'const fs=require("fs"),d="/mnt/project-files/shorts/";const h=fs.existsSync(d)?fs.readdirSync(d).filter(f=>fs.existsSync(d+f+"/meta.json")).map(f=>JSON.parse(fs.readFileSync(d+f+"/meta.json"))).filter(m=>m.status!=="proposed"&&m.status!=="discarded"):[];fs.writeFileSync("/tmp/shorts.json",JSON.stringify(h))'
  ```

### A2. Three topics

```sh
node channel/pick.mjs /tmp/shorts.json "$DATE" > /tmp/pick.json
```

The weekday of `DATE` decides the rubric (Mon Space, Tue Body, Wed History Gossip, Thu Tech, Fri Psych, Sat Chemistry, Sun Nature, see `channel/rubrics.json`). Find **three** proposals for that rubric: one from the pick's `topic`, the other two from other topics of the rubric's `pool` (rubric `rule` applies). Each is **one concrete, surprising, true fact** not in `recentTitles`, something a curious adult says "wow" to, and that can be **shown in the picture** (no fact that only works as text). Make them different in kind (e.g. one current hook from the news or an anniversary, one classic, one odd). Check each with WebSearch and keep two good https sources. Health facts only from solid sources.

### A3. Design proposal

Draw **one** design proposal image in the house style **Neon-Flat** with `generator/spark_style.py` (rules in `generator/SPARK_STYLE.md`): a 3-up sheet of the three hook frames, one 1080×1920 frame per proposal (rubric badge, the phenomenon as the startling first image, Sparky with `wow`, the hook as a short label), scaled to 600 px high and placed side by side on `BG`, each with a big gold number 1/2/3 above it. Save as `$OUT/proposals.jpg` (quality 88). Look at it with the Read tool and fix it until each frame shows its phenomenon at a glance.

### A4. Ask Philipp

`mkdir -p $OUT` and write `$OUT/meta.json`:
`{ "date", "status": "proposed", "proposedAt", "rubric", "rubricName", "style": "spark-neon", "proposals": [{ "topic", "title": "<English, max 6 words>", "hook": "<first spoken sentence, English>", "fact": "<2-3 English sentences>", "visual": "<one line: what the picture shows>", "sources": [{"title","url"}] } x3] }`

Rename your thread to `Short <weekday German> <D.M.>: Themenwahl`. Post `post_message` with `proposals.jpg` attached, German:
`Vorschläge für morgen, <rubricName> (<Wochentag, D.M.>):` then numbered 1 to 3, per topic one bold English title, one German sentence what the viewer learns, one German line what the picture shows. Then: `Design: Neon-Flach wie immer, Bild hängt an. Wähl eine Nummer (oder schreib dein eigenes Thema / Änderungswünsche zum Design).`
Then `request_decision` (if you have no such tool, ask in the message instead) with the three titles as options (label = title, consequence = one German line), recommended = the one you think works best visually, reason in German. End your turn.

## Phase B. Philipp picked

Philipp's answer (a card choice or a message) wakes you.

- **A number / title:** that topic. Changes to the design in the same message: apply them.
- **His own topic:** research it as in A2 (one fact, two sources) and use it.
- **"keins" / wants new ones:** go back to A2 with three new facts, new sheet, new card.
- **Only design feedback:** redraw the sheet with the change, ask again.
- **Unclear:** take the most likely reading, say which in one line, go on.

Write the chosen proposal's fields to the top level of `meta.json` (`topic`, `title`, `hook`, `fact`, `sources`), `"status": "producing"`, `"startedAt"`, `"pickedAt"`. Tell Philipp in one line that you're building it (about 15 min). If a design change is something every future Short should have, note it at the end of `generator/SPARK_STYLE.md` on branch `claude/funke-daily-fix` with a pull request, and say so.

## Phase B. Make the Short (after Philipp picked)

Produce it exactly as `generator/DAILY.md` step 3 says (setup, Lemo-Opuscar, voice, burned-in subtitles, the phenomenon visible in the picture, 40 to 60 s, 1080×1920, under 19 MB, `poster.jpg`), project folder `/tmp/funke/DATE`, with these channel rules on top. **Language: English** for everything in the film and on YouTube (narration, on-screen text, subtitles, title, description), use the English voice and subtitles from step 3. Only your messages to Philipp are German.

- **Style**: always the one house style **Neon-Flat** (`spark-neon`), exactly as `generator/SPARK_STYLE.md` says: draw every frame with `generator/spark_style.py` (Pillow), including the rubric badge (`finish(rubric=...)`), Sparky the mascot and the end card (`end_card`). This replaces the Lemo-Opuscar style choice in `generator/DAILY.md` step 3 (use the library only for timing, music and technique, never for the look). Colours and font come from `spark_style.py`; the rubric's `color` is the badge colour.
- **Same frame every day**: the rubric badge (`finish(rubric=...)`, e.g. "CHEMISTRY SATURDAY") at the top for the whole film; subtitles as step 3 says; nothing important in the bottom 420 px or the right 140 px (Shorts buttons).
- **Story**: the hook is spoken and shown in the first 2 seconds (a question or a startling image), then the mechanism shown visually step by step, then the payoff. End with a question to the viewers (shown and spoken), then the 2 s end card `end_card(t)` from `spark_style.py`. Sparky appears in the hook and with the closing question.
- If `channel/rubrics.json` has a `rule` for the rubric, follow it.

## Phase B (cont.). Deliver for review

1. Copy `final.mp4`, `poster.jpg` and `subtitles_en.srt` (if it exists) from `/tmp/funke/DATE` into `$OUT`. Update `meta.json`: `"status": "review"`, `"durationSec"`, `"readyAt"`.
2. Rename the thread to `Short <weekday German> <D.M.>: Freigabe`. Post `post_message` with `final.mp4` and `poster.jpg` attached, German: `Short für <Wochentag> fertig: "<title>" (<rubricName>, <n> s). Video hängt an.` Below it the English YouTube title and description you will use (see C1), ready to copy.
3. `request_decision`: question `Short "<title>" hochladen?`, options `Hochladen` (privat auf YouTube, du stellst ihn in Studio auf Öffentlich), `Ändern` (schreib, was anders soll), `Verwerfen` (kein Upload), recommended `Hochladen`. End your turn.

If he wants changes (card or message): make them, deliver again (step 2 and 3). `Verwerfen`: `"status": "discarded"`, say `Verworfen.`, resolve the thread.

## Phase C. Philipp released it

Only after he chose `Hochladen` or wrote a clear yes (`ja`, `hochladen`, `passt`, `go`).

### C1. Upload

If `YT_REFRESH_TOKEN` is set:
```sh
python3 channel/upload.py --file $OUT/final.mp4 --title "<title> #Shorts" \
  --description "<hook>\n\n<fact>\n\nSources:\n<url 1>\n<url 2>\n\n<rubricName> · One aha a day.\n#Shorts #DidYouKnow #Science #DailySpark #<Rubric>" \
  --tags "facts,did you know,science,<rubric>,<topic>" --lang en
```
Subtitles are burned in, so no caption track is uploaded. **Always private** (the default): never `--privacy public`, never `--publish-at`. One upload per day at most.

Update `meta.json`: `"status": "uploaded"` (or `"ready"` without YouTube), `"youtubeId"`, `"youtubeUrl"`, `"uploadedAt"`, and `"uploadError"` if it failed.

### C2. Last message

- uploaded: `Hochgeladen (privat): https://studio.youtube.com/video/<youtubeId>/edit · Dort auf Öffentlich stellen, wann du willst (z. B. morgen früh).` As long as the YouTube API audit is pending, YouTube keeps API uploads locked private; if Studio does not let him make it public, add: `Solange die API-Prüfung läuft, bleibt er gesperrt: lade final.mp4 von oben selbst in der YouTube-App hoch.`
- no YouTube: `Fertig zum Posten: final.mp4 oben herunterladen und in der YouTube-App hochladen.`

Rename the thread to `Short <weekday German> <D.M.>: hochgeladen` and resolve it.

## If something failed

Write `"status": "failed", "error": "<one line>"` into `$OUT/meta.json` and say in your thread in German what broke and whether you can retry, so the next run (or Philipp) can fix it.

## Never

- Change the repo, except a fix to `channel/` or `generator/` on branch `claude/funke-daily-fix` with a pull request.
- Build before Philipp picked; upload before he released it; upload anything public or more than one video per day.
- Touch other days' folders in `/mnt/project-files/shorts/`.
