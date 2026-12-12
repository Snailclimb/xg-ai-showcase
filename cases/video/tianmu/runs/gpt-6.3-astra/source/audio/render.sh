#!/bin/sh
set -eu
cd "$(dirname "$0")"
c++ -std=c++17 -O3 score.cpp -o score
./score "$@"
