#!/usr/bin/env bash
# Re-link the already-compiled IQ-TREE objects as a browser module (no recompiling).
# Output: BUILD/iqtree3-web.js + iqtree3-web.wasm, loaded with createIQTree({...}).
set -euo pipefail
BUILD=${BUILD:-/home/claude/src/build-wasm}
source /home/claude/src/emsdk/emsdk_env.sh >/dev/null 2>&1
cd "$BUILD"
cmd=$(cat CMakeFiles/iqtree3.dir/link.txt)
cmd=${cmd//-sNODERAWFS=1/}            # browser: in-memory file system instead of the disk
cmd=${cmd//-sEXIT_RUNTIME=1/}
cmd=${cmd//-o iqtree3.js/-o iqtree3-web.js}
WEB="-sMODULARIZE=1 -sEXPORT_NAME=createIQTree -sENVIRONMENT=web,worker -sINVOKE_RUN=0 \
 -sFORCE_FILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS=callMain,FS"
eval "$cmd $WEB"
ls -la iqtree3-web.js iqtree3-web.wasm
