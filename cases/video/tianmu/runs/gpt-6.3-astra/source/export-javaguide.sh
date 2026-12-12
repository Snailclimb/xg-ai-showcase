#!/bin/zsh
set -euo pipefail
cd "$(dirname "$0")"
zsh compile.sh
mkdir -p previews
ff=${FFMPEG:-ffmpeg}
if ! "$ff" -version >/dev/null 2>&1; then
    print -u2 "请设置 FFMPEG，指向可用的 FFmpeg 程序"
    exit 1
fi
out=${1:-"洞天石扉，訇然中开·JavaGuide.mp4"}
# 360 frames. Adaptive 5-19 temporal samples. Keep the bright rim of the clouds when encoding to Rec.709.
./render 1080 0 film | "$ff" -hide_banner -loglevel warning -n \
   -f rawvideo -pix_fmt rgba -s:v 2268x1080 -framerate 24 -i pipe:0 -i audio/mix.wav \
   -map 0:v:0 -map 1:a:0 -t 15 -vf "scale=out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p,setsar=1,drawtext=fontfile=/System/Library/Fonts/Supplemental/Georgia Bold.ttf:text=JavaGuide:fontsize=43:fontcolor=0xFFF6DE@0.77:borderw=1:bordercolor=0x151E27@0.34:shadowx=1:shadowy=2:shadowcolor=0x131D22@0.50:x=w-tw-118:y=h-th-72" \
   -c:v libx264 -preset slow -crf 14 -profile:v high -level:v 5.0 -threads 10 -g 48 \
   -colorspace bt709 -color_primaries bt709 -color_trc bt709 -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -tag:v avc1 \
   -c:a aac -b:a 288k -ar 48000 -movflags +faststart+write_colr "$out"
