#!/usr/bin/env bash
# Live-debate check for a Short topic with the last30days skill (.claude/skills/last30days).
# Usage: channel/trend.sh "<topic in plain English>" [extra last30days flags]
# Prints the engine's compact evidence (Reddit, YouTube, HN, Polymarket, + TikTok/Instagram/X
# when keys are set) for the last 30 days, weighted to the channel audience (PH/SEA + English world).
set -u
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SKILL="$REPO/.claude/skills/last30days"
PY="$(command -v python3.13 || command -v python3.12 || command -v python3)"

# One-time setup per container (no secrets): mark setup done, never read browser cookies.
mkdir -p "$HOME/.config/last30days"
if ! grep -q "SETUP_COMPLETE=true" "$HOME/.config/last30days/.env" 2>/dev/null; then
  printf 'SETUP_COMPLETE=true\nFROM_BROWSER=off\n' >> "$HOME/.config/last30days/.env"
  chmod 600 "$HOME/.config/last30days/.env"
fi
# YouTube search/transcripts need yt-dlp (from PyPI).
command -v yt-dlp >/dev/null 2>&1 || pip install -q --user yt-dlp >/dev/null 2>&1
export PATH="$HOME/.local/bin:$PATH"
# Pure-Python engine: don't download the prebuilt Rust binary.
export LAST30DAYS_ENGINE=python
# The default android client gets "format not available" from cloud IPs; android_vr works without cookies.
export LAST30DAYS_YT_PLAYER_CLIENT="${LAST30DAYS_YT_PLAYER_CLIENT:-android_vr}"

# Audience subreddits (Philipp, 2026-12-16: PH 21.6 %, US, UK, India, MY, AU, ZA, CA, ID, NZ).
SUBS="${TREND_SUBS:-Philippines,AskPH,science,todayilearned,AskReddit}"

exec "$PY" -I "$SKILL/scripts/last30days.py" "$1" \
  --research-only --quick --auto-resolve --no-browser-cookies \
  --emit compact --save-dir "" --days 30 \
  --search "${TREND_SOURCES:-reddit,youtube,tiktok,instagram,hackernews,polymarket}" \
  --subreddits "$SUBS" "${@:2}"
