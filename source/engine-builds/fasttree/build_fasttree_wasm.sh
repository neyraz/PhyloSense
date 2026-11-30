#!/usr/bin/env bash
# Compile FastTree 2.2.0 (double precision, the default in 2.2.0) to WebAssembly
# (fasttree.js + fasttree.wasm). FastTree.c is used unmodified, as downloaded from
# https://github.com/morgannprice/fasttree . -msimd128 lets the compiler use
# WebAssembly SIMD instructions (about 10-20% faster in Chrome/Edge).
set -euo pipefail
SRC=${SRC:-/home/claude/src/fasttree/FastTree.c}
OUT=${OUT:-$(pwd)/out}
source ${EMSDK_ENV:-/home/claude/src/emsdk/emsdk_env.sh} >/dev/null 2>&1
mkdir -p "$OUT"
# compile from FastTree's own folder so the file name inside error messages is just "FastTree.c"
cd "$(dirname "$SRC")"
emcc -O3 -msimd128 "$(basename "$SRC")" -lm -o "$OUT/fasttree.js" \
  -sMODULARIZE=1 -sEXPORT_NAME=createFastTree -sENVIRONMENT=web,worker,node \
  -sINVOKE_RUN=0 -sEXIT_RUNTIME=1 -sFORCE_FILESYSTEM=1 \
  -sEXPORTED_RUNTIME_METHODS=callMain,FS \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=4GB -sSTACK_SIZE=16MB
ls -la "$OUT/fasttree.js" "$OUT/fasttree.wasm"
