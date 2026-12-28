#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
export WGPU_HOME=${WGPU_HOME:-"$root/.tools/wgpu-29"}
test -d .tools/bloodshot/pkg || bash tools/setup.sh
mkdir -p public/models build
# Stage only our film in the pinned Bloodshot workspace. The upstream package
# includes subfolders of examples as leaf batches.
src=.tools/bloodshot/src/examples/flagship/uprift
mkdir -p "$src"
for f in bloodshot/uprift/*.blood; do
  cmp -s "$f" "$src/$(basename "$f")" || cp "$f" "$src"
done
digest=$(cat bloodshot/uprift/*.blood .tools/bloodshot/scripts/BLOOD_SHA tools/assets.sh | git hash-object --stdin)
if [[ "$digest" != "$(cat build/film-key 2>/dev/null || true)" || ! -f build/studio.glb || "${1:-}" == "--force" ]]; then
  (cd .tools/bloodshot && ./scripts/bloodshot build uprift &&
    ./target/uprift --export-glb "$root/build/studio.glb" --at f0)
  echo "$digest" > build/film-key
fi
node tools/pack.mjs
