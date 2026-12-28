#!/usr/bin/env bash
# Native tests and Bloodshot use the system C compiler. Only the browser
# target uses this LLVM pair. Changing either optimizer can change the module.
set -euo pipefail
cd "$(dirname "$0")/.."
install_sdk() {
  local arch digest out name stage
  case "$(uname -sm)" in
    'Linux x86_64') arch=x86_64-linux; digest=92848e3c1e3ba924d88489232ab916af7e7ff143ae9dd5f0e437ee0ba4e88d72 ;;
    'Linux aarch64') arch=arm64-linux; digest=9f80f1cf1a9fcbcd205a9ac1f0a73b3e979b1f21a91838969429a4fd6401c76d ;;
    'Darwin arm64') arch=arm64-macos; digest=257b6c4cf1fa06006418c59e7c53a5ccf7d7020a8f18698ddef5550c17db3109 ;;
    *) echo "For this host, set BLOOD_CC and BLOOD_WASM_LD to Clang and LLD 23." >&2; exit 1 ;;
  esac
  name="wasi-sdk-35.0-$arch"
  out="$PWD/.tools/wasm-kit/$name"
  if [[ ! -x "$out/bin/clang" || ! -x "$out/bin/wasm-ld" ]]; then
    mkdir -p .tools/wasm-kit
    stage=$(mktemp -d "$PWD/.tools/wasm-kit/download.XXXXXXXX")
    (
      cd "$stage"
      trap 'rm -rf -- "$stage"' EXIT
      echo "Downloading the pinned WebAssembly tools from WebAssembly/wasi-sdk..."
      curl -fsSL --proto '=https' --tlsv1.2 --retry 3 \
        "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/$name.tar.gz" -o sdk.tar.gz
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
