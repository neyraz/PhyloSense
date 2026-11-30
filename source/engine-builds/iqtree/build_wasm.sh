#!/usr/bin/env bash
# Build IQ-TREE 3 as WebAssembly with Emscripten.
#   SRC   = patched IQ-TREE source (python3 patch_iqtree_wasm.py <SRC>)
#   BUILD = build folder
# Produces BUILD/iqtree3.js + iqtree3.wasm (Node CLI variant, used for testing);
# the browser variant is re-linked from the same objects by link_web.sh.
set -euo pipefail
SRC=${SRC:-/home/claude/src/iqtree3-wasm}
BUILD=${BUILD:-/home/claude/src/build-wasm}
DEPS=${DEPS:-/home/claude/src/deps}
source /home/claude/src/emsdk/emsdk_env.sh >/dev/null 2>&1

# -msimd128 : use WebAssembly SIMD (128-bit vectors)
# -msse4.2  : let IQ-TREE's SSE kernels compile; Emscripten maps SSE to wasm SIMD
# -fwasm-exceptions : native WebAssembly C++ exceptions (IQ-TREE uses try/catch)
# -DEIGEN_DONT_VECTORIZE : Eigen has no WebAssembly SIMD backend (only small matrices, not the hot path)
CFLAGS="-msimd128 -msse4.2 -fwasm-exceptions -DEIGEN_DONT_VECTORIZE"
LDFLAGS="-fwasm-exceptions -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=4GB -sSTACK_SIZE=16MB -sNODERAWFS=1 -sEXIT_RUNTIME=1"

mkdir -p "$BUILD" && cd "$BUILD"
emcmake cmake "$SRC" -DCMAKE_BUILD_TYPE=Release \
  -DIQTREE_FLAGS="single novx nostrip" -DUSE_CMAPLE=OFF \
  -DEIGEN3_INCLUDE_DIR="$DEPS/eigen3" -DBoost_INCLUDE_DIR="$DEPS/include" \
  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=BOTH -DTERRAPHAST_ARCH_NATIVE=OFF \
  -DCMAKE_C_FLAGS="$CFLAGS" -DCMAKE_CXX_FLAGS="$CFLAGS" \
  -DCMAKE_EXE_LINKER_FLAGS="$LDFLAGS" > cmake.log 2>&1
make -k -j"$(nproc)" > make.log 2>&1
