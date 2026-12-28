#!/usr/bin/env bash
# Internal step. Only the generated example folder belongs to this project.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
if [[ ! -d .tools/bloodshot/pkg/ui || ! -x .tools/bloodshot/.toolchain/blood-0.0.23-f3fc22cb0/bin/blood ]]; then
  bash tools/setup.sh
fi
export WGPU_HOME=${WGPU_HOME:-"$root/.tools/wgpu-29"}
src=.tools/bloodshot/src/examples/flagship/uprift
mkdir -p "$src" build/stale
for old in "$src"/*.blood; do
  [[ -e "$old" ]] || continue
  [[ -f "bloodshot/uprift/$(basename "$old")" ]] || mv -- "$old" "build/stale/$(basename "$old").$$"
done
for f in bloodshot/uprift/*.blood; do
  cmp -s "$f" "$src/$(basename "$f")" || cp "$f" "$src"
done
cd .tools/bloodshot
./scripts/bloodshot build uprift
./target/uprift --export-glb "$root/build/studio.glb" --at f0
