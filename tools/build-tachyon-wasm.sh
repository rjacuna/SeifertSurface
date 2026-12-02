#!/bin/sh
# Build with Emscripten from the Tachyon 0.99.5 source distribution.
set -eu
source_dir=$(cd "${1:?usage: build-tachyon-wasm.sh /path/to/tachyon}" && pwd)
root=$(cd "$(dirname "$0")/.." && pwd)
vendor="$root/web/js/vendor"
# parvol.c is an obsolete experimental source excluded by Tachyon's Unix build.
set --
for file in "$source_dir"/src/*.c; do
  [ "${file##*/}" = parvol.c ] || set -- "$@" "$file"
done
env -u CPATH -u C_INCLUDE_PATH -u CPLUS_INCLUDE_PATH -u SDKROOT emcc -D_GNU_SOURCE -include sys/time.h -O3 --no-entry -Wno-format -I"$source_dir/src" -I"$source_dir/demosrc" \
  "$root/tools/tachyon-wasm.c" "$@" "$source_dir/demosrc/parse.c" \
  -sMODULARIZE=1 -sEXPORT_NAME=createTachyon -sENVIRONMENT=worker,node \
  -sALLOW_MEMORY_GROWTH=1 -sFORCE_FILESYSTEM=1 \
  '-sEXPORTED_FUNCTIONS=["_render_tachyon","_malloc","_free"]' \
  '-sEXPORTED_RUNTIME_METHODS=["FS","HEAPU8"]' -o "$vendor/tachyon.js"
cp "$source_dir/Copyright" "$vendor/tachyon.LICENSE"
