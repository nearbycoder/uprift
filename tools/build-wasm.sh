#!/usr/bin/env bash
# Native tests and Bloodshot use the system C compiler. Only the browser
# target uses this LLVM pair. Changing either optimizer can change the module.
set -euo pipefail
cd "$(dirname "$0")/.."
install_sdk() {
  local arch digest out name stage
  case "$(uname -sm)" in
    'Linux x86_64') arch=x86_64-linux; digest=0ba8b5bfaeb2adf3f29bab5841d76cf5318ab8e1642ea195f88baba1abd47bce ;;
    'Linux aarch64') arch=arm64-linux; digest=4f98ee738c7abb45c81a94d1461fc53cc569d1cd01498951c8184d841a027844 ;;
    'Darwin arm64') arch=arm64-macos; digest=85c997a2665ead91673b5bb88b7d0df3fc8900df3bfa244f720d478187bbdc78 ;;
    *) echo "For this host, set BLOOD_CC and BLOOD_WASM_LD to Clang and LLD 22." >&2; exit 1 ;;
  esac
  name="wasi-sdk-33.0-$arch"
  out="$PWD/.tools/wasm-kit/$name"
  if [[ ! -x "$out/bin/clang" || ! -x "$out/bin/wasm-ld" ]]; then
    mkdir -p .tools/wasm-kit
    stage=$(mktemp -d "$PWD/.tools/wasm-kit/download.XXXXXXXX")
    (
      cd "$stage"
      trap 'rm -rf -- "$stage"' EXIT
      echo "Downloading the pinned WebAssembly tools from WebAssembly/wasi-sdk..."
      curl -fsSL --proto '=https' --tlsv1.2 --retry 3 \
        "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-33/$name.tar.gz" -o sdk.tar.gz
      if command -v sha256sum >/dev/null; then
        echo "$digest  sdk.tar.gz" | sha256sum -c -
      else
        echo "$digest  sdk.tar.gz" | shasum -a 256 -c -
      fi
      tar -xzf sdk.tar.gz
      test -x "$name/bin/clang"
      test -x "$name/bin/wasm-ld"
      mv "$name" "$out"
    )
  fi
  export BLOOD_CC="$out/bin/clang" BLOOD_WASM_LD="$out/bin/wasm-ld"
}
if [[ -z "${BLOOD_CC:-}" || -z "${BLOOD_WASM_LD:-}" ]]; then
  install_sdk
fi
"$BLOOD_CC" --version | head -n 1
"$BLOOD_WASM_LD" --version
if [[ "${1:-}" == "--install" ]]; then exit 0; fi
exec tools/blood build uprift --emit cdylib --target wasm32-unknown-unknown --opt 3 -o ../public/uprift.wasm
