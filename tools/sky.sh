#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
bin=${BLOOD_BIN:-"$PWD/.tools/bloodshot/.toolchain/blood-0.0.23-f3fc22cb0/bin/blood"}
if [[ ! -x "$bin" ]]; then bash tools/setup.sh --wasm; fi
(cd assets/source/sky && "$bin" build sky --emit cdylib --target wasm32-unknown-unknown --opt 3 -o ../../../build/weather.wasm)
node tools/paving.mjs
if [[ "${1:-}" != "--paving" ]]; then node tools/sky.mjs; fi
