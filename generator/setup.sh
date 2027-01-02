#!/bin/sh
# Funke daily run: prepare the tools for one film in a fresh cloud session.
#   . generator/setup.sh        (source it, so PATH and LIB stay set)
# - Lemo-Opuscar library in ~/lemo-opuscar (git clone from github.com)
# - ffmpeg 7+ from PyPI (imageio-ffmpeg), linked as ~/.local/funke-bin/ffmpeg ahead of the system's 6.1
# - Voice: Kokoro (English, default) and Piper (German), offline, + Whisper small for the hear-back check; models from
#   GitHub releases (kokoro-onnx, sherpa-onnx), since Hugging Face and edge-tts are blocked in the cloud
set -e
HERE=$(cd "$(dirname "${0:-.}")" 2>/dev/null && pwd || pwd)
BIN=$HOME/.local/funke-bin; mkdir -p "$BIN"
TOOLS=$HOME/.local/funke-venv
[ -x "$TOOLS/bin/python" ] || python3 -m venv "$TOOLS"
"$TOOLS/bin/pip" -q install imageio-ffmpeg kokoro-onnx piper-tts sherpa-onnx soundfile scipy numpy pillow pedalboard
ln -sf "$("$TOOLS/bin/python" -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())')" "$BIN/ffmpeg"
export PATH="$BIN:$PATH"
ffmpeg -version | head -1

# voice models (~/.local/funke-tts): kokoro (English), thorsten-high / thorsten-emotional (German), whisper-small for asr.py
export FUNKE_TTS_MODELS=$HOME/.local/funke-tts; mkdir -p "$FUNKE_TTS_MODELS"
REL=https://github.com/k2-fsa/sherpa-onnx/releases/download
mkdir -p "$FUNKE_TTS_MODELS/kokoro"
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -s "$FUNKE_TTS_MODELS/kokoro/$f" ] || curl -sfL -o "$FUNKE_TTS_MODELS/kokoro/$f" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f" || echo "could not fetch $f"
done
for m in tts-models/vits-piper-de_DE-thorsten-high tts-models/vits-piper-de_DE-thorsten_emotional-medium asr-models/sherpa-onnx-whisper-small; do
  [ -d "$FUNKE_TTS_MODELS/${m#*/}" ] || curl -sfL "$REL/$m.tar.bz2" | tar xj -C "$FUNKE_TTS_MODELS" || echo "could not fetch $m"
done
rm -f "$FUNKE_TTS_MODELS"/sherpa-onnx-whisper-small/small-*coder.onnx 2>/dev/null   # keep only the int8 files (saves 1 GB)
export FUNKE_PY="$TOOLS/bin/python"
if [ -s "$FUNKE_TTS_MODELS/kokoro/kokoro-v1.0.onnx" ]; then export FUNKE_TTS=kokoro; else export FUNKE_TTS=none; fi
echo "FUNKE_TTS=$FUNKE_TTS  (narrate: \$FUNKE_PY generator/narrate.py script.json OUT --check)"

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
