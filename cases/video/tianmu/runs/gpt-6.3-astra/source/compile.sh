#!/bin/zsh
set -eu
clang++ -std=c++17 -O3 -Wno-format-security -fobjc-arc -framework Metal -framework Foundation -I/opt/homebrew/opt/libpng/include -L/opt/homebrew/opt/libpng/lib -lpng render.mm -o render
