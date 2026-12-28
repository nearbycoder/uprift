#!/usr/bin/env bash
# GitHub and development machines can have different versions of wasm-ld.
# Use the same multi-platform LLD distribution for byte-for-byte rebuilds.
set -euo pipefail
version=1.99.1
if ! command -v rustup >/dev/null; then
  echo "Install rustup for the pinned release linker, or set BLOOD_WASM_LD to wasm-ld 23." >&2
  exit 1
fi
if ! rustup which --toolchain "$version" rustc >/dev/null 2>&1; then
  rustup toolchain install "$version" --profile minimal --no-self-update >&2
fi
compiler=$(rustup which --toolchain "$version" rustc)
host=$("$compiler" -vV | awk '/^host:/ {print $2}')
path=$("$compiler" --print sysroot)/lib/rustlib/$host/bin/gcc-ld/wasm-ld
"$path" --version >&2
printf '%s\n' "$path"
