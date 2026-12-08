#!/bin/sh
# Funke daily run: prepare the tools for one film in a fresh cloud session.
#   . generator/setup.sh        (source it, so PATH and LIB stay set)
# - Lemo-Opuscar library in ~/lemo-opuscar (git clone from github.com)
# - ffmpeg 7+ from PyPI (imageio-ffmpeg), linked as ~/.local/funke-bin/ffmpeg ahead of the system's 6.1
# - German voice: edge-tts (Microsoft neural voices) if speech.platform.bing.com is reachable, else espeak-ng + mbrola
set -e
HERE=$(cd "$(dirname "${0:-.}")" 2>/dev/null && pwd || pwd)
BIN=$HOME/.local/funke-bin; mkdir -p "$BIN"
TOOLS=$HOME/.local/funke-venv
[ -x "$TOOLS/bin/python" ] || python3 -m venv "$TOOLS"
"$TOOLS/bin/pip" -q install imageio-ffmpeg edge-tts
ln -sf "$("$TOOLS/bin/python" -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())')" "$BIN/ffmpeg"
ln -sf "$TOOLS/bin/edge-tts" "$BIN/edge-tts"
export PATH="$BIN:$PATH"
ffmpeg -version | head -1

if timeout 15 "$TOOLS/bin/edge-tts" --voice de-DE-ConradNeural --text "Test" --write-media /tmp/funke-tts-test.mp3 >/dev/null 2>&1; then
  export FUNKE_TTS=edge
else
  command -v espeak-ng >/dev/null || { apt-get update -qq >/dev/null 2>&1; apt-get install -y -qq espeak-ng mbrola-de2 >/dev/null 2>&1 || true; }
  export FUNKE_TTS=espeak
fi
echo "FUNKE_TTS=$FUNKE_TTS"

export LEMO_OPUSCAR_HOME=$HOME/lemo-opuscar
if [ ! -f "$LEMO_OPUSCAR_HOME/AGENTS.md" ]; then
  git clone -q --depth 1 https://github.com/lemomo-ai/lemo-opuscar.git /tmp/lemo-skill
  cp -r /tmp/lemo-skill/plugin/skills/lemo-opuscar "$HOME/.local/lemo-skill"
  rm -rf /tmp/lemo-skill
fi
SKILL=$HOME/.local/lemo-skill/scripts/setup.sh
[ -f "$SKILL" ] || SKILL=$LEMO_OPUSCAR_HOME/plugin/skills/lemo-opuscar/scripts/setup.sh
sh "$SKILL" | tail -1
sh "$SKILL" deps music | tail -3
export LIB=$LEMO_OPUSCAR_HOME
echo "LIB=$LIB"
