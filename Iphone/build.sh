#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/Web"

npx tauri ios build --ci --no-sign --archive-only --target aarch64
rm -rf "$ROOT/Iphone/Memoria-iOS-unsigned.app"
cp -R "$ROOT/Web/src-tauri/gen/apple/build/memoria_iOS.xcarchive/Products/Applications/Memoria.app" "$ROOT/Iphone/Memoria-iOS-unsigned.app"
du -sh "$ROOT/Iphone/Memoria-iOS-unsigned.app"
