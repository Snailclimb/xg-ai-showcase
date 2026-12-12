#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if (( $# < 3 )); then
    echo "用法：bash preview.sh 宽度 采样数 帧号 [帧号 ...]" >&2
    exit 2
fi
ff=${FFMPEG:-ffmpeg}
if ! "$ff" -version >/dev/null 2>&1; then
    echo "请设置 FFMPEG，指向可用的 FFmpeg 程序" >&2
    exit 1
fi
width=$1
samples=$2
shift 2
for ((i=0; i<$#; i++)); do
    printf -v out 'test/frame%02d.png' "$i"
    if [[ -e "$out" || -L "$out" ]]; then
        echo "请先移走已有的 $out" >&2
        exit 1
    fi
done
mkdir -p test
./build/lake "$width" "$samples" 24 0 "$#" "$@" | "$ff" -loglevel error -n -f rawvideo -pixel_format rgba -video_size "${width}x$((width*9/16))" -framerate 24 -i - -pix_fmt rgb24 -start_number 0 test/frame%02d.png
