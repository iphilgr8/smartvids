# Daily Spark Shorts channel (English)

English knowledge Shorts, 4 to 5 per day since 2026-12-19 (weekday rubric + mind/thinking-style topics), one house look, voice and burned-in subtitles.

- `rubrics.json`: weekday rubrics, topic pools, house styles, colours, `batch` (videos per day) and `mind` (thinking-style topics)
- `pick.mjs`: today's rubric and topic
- `DAILY.md`: what the unattended daily run does (10 proposals → Philipp picks 4-5 → build with `generator/shorts_kit/` → scheduled public upload after his release; output in /mnt/project-files/shorts/DATE/<n>-<slug>/)
- `upload.py`: YouTube Data API upload (env `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`)
- `brand/`: logo (`profile.png` 800×800) and banner (`banner.png` 2560×1440), made by `logo.mjs`
