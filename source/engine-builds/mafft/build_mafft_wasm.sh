#!/usr/bin/env bash
# Compile the MAFFT programs used by the standard strategies into ONE WebAssembly
# module (mafft.js + mafft.wasm). No MAFFT source file is modified: each
# program's main() and arguments() are renamed with -D at compile time.
set -euo pipefail
SRC=${SRC:-/home/claude/src/mafft/core}
OUT=${OUT:-/home/claude/src/build-mafft-wasm}
HERE=$(cd "$(dirname "$0")" && pwd)
source /home/claude/src/emsdk/emsdk_env.sh >/dev/null 2>&1

# Same as MAFFT's Makefile (-O3 -std=c99) but without -Denablemultithread (single thread).
CFLAGS="-O3 -std=c99 ${EXTRA_CFLAGS:-}"
LIBOBJ="mtxutl io mltaln9 tddis constants MSalignmm partSalignmm Lalignmm rna Salignmm Dalignmm
        Falign Falign_localhom Galign11 Lalign11 genalign11 SAalignmm defs fft fftFunctions
        addfunctions pairlocalalign MSalign11 nj tditeration treeOperation"
PROGS="countlen tbfast disttbfast dndpre dvtditr f2cl"

mkdir -p "$OUT" && cd "$OUT"
for o in $LIBOBJ; do emcc $CFLAGS -c "$SRC/$o.c" -o "$o.o" & done; wait
for p in $PROGS; do emcc $CFLAGS -Dmain=${p}_main -Darguments=${p}_arguments -c "$SRC/$p.c" -o "$p.o" & done; wait
emcc $CFLAGS -c "$HERE/mafft_wasm_main.c" -o mafft_wasm_main.o ${EXTRA_OBJ:-}

emcc -O3 *.o -lm -o mafft.js \
  -sMODULARIZE=1 -sEXPORT_NAME=createMAFFT -sENVIRONMENT=web,worker,node \
  -sINVOKE_RUN=0 -sEXIT_RUNTIME=1 -sFORCE_FILESYSTEM=1 \
  -sEXPORTED_RUNTIME_METHODS=callMain,FS \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=4GB -sSTACK_SIZE=16MB
ls -la mafft.js mafft.wasm
