# Example: Belousov-Zhabotinsky in 22 s (English voice + burned captions)

Test film for the "show it, don't tell it" rule (generator/DAILY.md 3a). Plain Python + Pillow, no browser.

```sh
. generator/setup.sh
$FUNKE_PY generator/narrate.py generator/examples/belousov/script.json /tmp/vt/out --check
$FUNKE_PY generator/examples/belousov/mix.py                       # voice + quiet pad/tick -> /tmp/vt/mix.wav
$FUNKE_PY generator/examples/belousov/render.py "$(which ffmpeg)"  # frames -> /tmp/vt/raw.mp4
$FUNKE_PY generator/burn_captions.py /tmp/vt/raw.mp4 /tmp/vt/out /tmp/vt/final.mp4
```

What makes it clear without sound: the flask fills a third of the frame from second 0; a big RED/BLUE label;
a live trace of the colour over the last 6 s at the top; the colour snaps exactly on the spoken words
(timings from `words.json`); the iron ion loses and regains its electron while the voice says so.
