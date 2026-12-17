# Vendored copy

- Source: https://github.com/mvanhorn/last30days-skill (MIT, see LICENSE), folder `skills/last30days`
- Version: v4.10.0, commit 736e2ea715d52645f14542f448980166d49d5a05 (2026-12-15)
- Left out: `assets/` (demo media, 14 MB), `agents/`, and the author's dev/eval scripts listed in `.skillignore`.
- Used by the Daily Spark run through `channel/trend.sh` (headless, no browser cookies, `LAST30DAYS_ENGINE=python` so no prebuilt binary is downloaded).
- Update: copy the folder again from a newer tag and read the diff before committing.
