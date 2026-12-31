#!/usr/bin/env bash
# Install the game compiler independently of Bloodshot's asset toolchain.
set -euo pipefail
cd "$(dirname "$0")/.."
version=0.0.28
dest="$PWD/.tools/blood-$version"
if [[ ! -x "$dest/blood" ]]; then
  case "$(uname -sm)" in
    'Linux x86_64') host=linux-x86_64; sum=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b ;;
    'Linux aarch64') host=linux-arm64; sum=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce ;;
    'Darwin arm64') host=macos-arm64; sum=67037f4b13d6e8eacfd9f320dac2a02f9f6fe393263bed06d02ba281db2d9ee1 ;;
    *) echo "No pinned Blood $version archive for $(uname -sm)." >&2; exit 1 ;;
  esac
  mkdir -p .tools
  stage=$(mktemp -d "$PWD/.tools/blood.XXXXXXXX")
  trap 'rm -rf -- "$stage"' EXIT
  curl -fsSL --retry 3 "https://github.com/anomalyco/blood/releases/download/v$version/blood-$version-$host.tar.gz" -o "$stage/blood.tar.gz"
  if command -v sha256sum >/dev/null; then
    echo "$sum  $stage/blood.tar.gz" | sha256sum -c -
  else
    echo "$sum  $stage/blood.tar.gz" | shasum -a 256 -c -
  fi
  mkdir "$stage/compiler"
  tar -xzf "$stage/blood.tar.gz" -C "$stage/compiler"
  test -x "$stage/compiler/blood"
  mv "$stage/compiler" "$dest"
fi
"$dest/blood" --version
