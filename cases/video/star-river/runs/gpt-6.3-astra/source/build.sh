#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
clang++ -O3 -fobjc-arc -std=c++17 src/lake.mm -framework Foundation -framework Metal -framework CoreGraphics -framework ImageIO -o build/lake
