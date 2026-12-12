#!/bin/bash
set -eu
cd "$(dirname "$0")"
FFMPEG="${FFMPEG:-ffmpeg}"
"$FFMPEG" -version >/dev/null
if [ -f movie.mp4 ]; then echo "请先移走已有的 movie.mp4" >&2; exit 1; fi
clang++ -O3 -fobjc-arc -std=c++17 main.mm -framework Foundation -framework Metal -framework CoreGraphics -framework ImageIO -o film
set -o pipefail
./film 3840 6 24 0 360 | "$FFMPEG" -hide_banner -loglevel warning -f rawvideo -pix_fmt rgba -s 3840x2160 -framerate 24 -i - -i mix.wav -map 0:v -map 1:a -vf 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1' -c:v libx264 -profile:v high -level:v 5.1 -preset medium -crf 15 -maxrate 118M -bufsize 154M -color_primaries bt709 -color_trc bt709 -colorspace bt709 -g 48 -bf 3 -c:a aac -b:a 256k -ar 48000 -t 15.000 -bsf:v 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1' -movflags +faststart -n movie.mp4
