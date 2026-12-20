#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="/opt/homebrew/opt/llvm/bin:$HOME/.cargo/bin:/opt/homebrew/bin:$PATH"

cd "$ROOT/Web"
npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis

OUT="$ROOT/Windows"
RELEASE="$ROOT/Web/src-tauri/target/x86_64-pc-windows-msvc/release"
rm -f "$OUT/Memoria.exe" "$OUT/"*-setup.exe
cp "$RELEASE/memoria.exe" "$OUT/Memoria.exe"
cp "$RELEASE/bundle/nsis/"*.exe "$OUT/"

ls -lh "$OUT/"*.exe
file "$OUT/Memoria.exe" "$OUT/"*-setup.exe
