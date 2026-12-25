#!/bin/sh
# Once per session: three.js + font loader into ~/.local/clay3d (needs generator/setup.sh for voice, ffmpeg and music).
set -e
K=$(cd "$(dirname "$0")" && pwd); V=$HOME/.local/clay3d; mkdir -p "$V"; cd "$V"
[ -d node_modules/three ] || npm i --silent --no-audit --no-fund --prefix "$V" three@0.188.0 opentype.js@2.0.2
cp node_modules/opentype.js/dist/opentype.mjs opentype.js
# three's TTFLoader imports opentype from a CDN that the cloud blocks: use the npm copy
sed "s#^import opentype from .*#import * as OT from '/vendor/opentype.js'; const opentype = OT.default ?? OT;#" node_modules/three/examples/jsm/loaders/TTFLoader.js > ttf.js
cp "$K/../fonts/SpaceGrotesk_700Bold.ttf" font.ttf
echo "clay3d ready: $V"
