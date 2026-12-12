#!/bin/bash
# Render in 16-bit floating-point on Metal, then encode a BT.709 delivery copy.
set -euo pipefail
cd "$(dirname "$0")"
out="满船清梦压星河（优化版）.mp4"
if [[ -e "$out" || -L "$out" ]]; then
    echo "请先移走已有的 $out" >&2
    exit 1
fi
ff=${FFMPEG:-ffmpeg}
if ! "$ff" -version >/dev/null 2>&1; then
    echo "请设置 FFMPEG，指向可用的 FFmpeg 程序" >&2
    exit 1
fi
bash ./build.sh
./build/lake 3840 0 24 0 288 | "$ff" -hide_banner -loglevel warning -n \
    -f rawvideo -pixel_format rgba -video_size 3840x2160 -framerate 24 -i pipe:0 \
    -i sound/lake.wav -map 0:v:0 -map 1:a:0 -filter:v "scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p" \
    -color_primaries bt709 -colorspace bt709 -color_trc bt709 -color_range tv \
    -c:v libx264 -preset medium -crf 14 -profile:v high -level:v 5.1 -g 48 -x264-params "aq-mode=3:aq-strength=0.85:deblock=-1,-1" \
    -c:a aac -b:a 256k -ar 48000 -ac 2 -t 12 -movflags +faststart "$out"
