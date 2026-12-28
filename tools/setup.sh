#!/usr/bin/env bash
# Checkouts, native dependencies and the Blood standard library stay local.
set -euo pipefail
cd "$(dirname "$0")/.."
pin=c3226e3b375bb0b9acabe508093c81f6b97066c8
mkdir -p .tools
if ! test -d .tools/bloodshot/.git; then
  git init -q .tools/bloodshot
  git -C .tools/bloodshot remote add origin https://github.com/anomalyco/bloodshot.git
  git -C .tools/bloodshot fetch --depth 1 origin "$pin"
  git -C .tools/bloodshot checkout -q --detach FETCH_HEAD
fi
test "$(git -C .tools/bloodshot rev-parse HEAD)" = "$pin" || { echo "Need Bloodshot $pin in .tools/bloodshot"; exit 1; }
if [[ "${1:-}" == "--wasm" ]]; then
  .tools/bloodshot/scripts/install-toolchain.sh --no-pkg
else
  if [[ "$(uname -sm)" == 'Linux x86_64' && ! -d ".tools/wgpu-29" && -z "${WGPU_HOME:-}" ]]; then
    curl -fLsS https://github.com/gfx-rs/wgpu-native/releases/download/v29.0.1.1/wgpu-linux-x86_64-release.zip -o .tools/wgpu.zip
    echo "95a4d90c071005a98d03eab348beaa6b07e16eb00d1dcdb9f8348f75eb97ec5a  .tools/wgpu.zip" | sha256sum -c
    unzip -q .tools/wgpu.zip -d .tools/wgpu-29
  fi
  export WGPU_HOME=${WGPU_HOME:-"$PWD/.tools/wgpu-29"}
  .tools/bloodshot/scripts/bloodshot setup
fi
tools/blood --version
