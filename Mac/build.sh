#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/Web"

npx tauri build
rm -rf "$ROOT/Mac/Memoria.app" "$ROOT/Mac/"*.dmg
cp -R "$ROOT/Web/src-tauri/target/release/bundle/macos/Memoria.app" "$ROOT/Mac/"
cp "$ROOT/Web/src-tauri/target/release/bundle/dmg/"*.dmg "$ROOT/Mac/"

ls -lh "$ROOT/Mac/"*.dmg
du -sh "$ROOT/Mac/Memoria.app"
