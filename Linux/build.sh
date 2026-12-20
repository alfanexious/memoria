#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/Linux"

if [[ "$(uname -s)" == "Linux" ]]; then
  cd "$ROOT/Web"
  npx tauri build --bundles deb,rpm,appimage || NO_STRIP=true npx tauri build --bundles deb,rpm,appimage
  rm -f "$OUT/"*.AppImage "$OUT/"*.deb "$OUT/"*.rpm
  cp "$ROOT/Web/src-tauri/target/release/bundle/appimage/"*.AppImage "$OUT/"
  cp "$ROOT/Web/src-tauri/target/release/bundle/deb/"*.deb "$OUT/"
  cp "$ROOT/Web/src-tauri/target/release/bundle/rpm/"*.rpm "$OUT/"
  chmod +x "$OUT/"*.AppImage
  ls -lh "$OUT/"*.AppImage "$OUT/"*.deb "$OUT/"*.rpm
  exit 0
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

tar -C "$ROOT/Web" \
  --exclude='node_modules' \
  --exclude='dist' \
  --exclude='src-tauri/target' \
  --exclude='src-tauri/gen/apple' \
  --exclude='src-tauri/gen/android' \
  --exclude='.DS_Store' \
  -cf - . | tar -C "$STAGE" -xf -

docker build --platform linux/amd64 -f "$OUT/Dockerfile" -t memoria-linux-builder "$STAGE"

CID="$(docker create --platform linux/amd64 memoria-linux-builder)"
trap 'docker rm -f "$CID" >/dev/null 2>&1 || true; rm -rf "$STAGE"' EXIT

rm -f "$OUT/"*.AppImage "$OUT/"*.deb "$OUT/"*.rpm
docker cp "$CID:/out/." "$OUT/"
chmod +x "$OUT/"*.AppImage
ls -lh "$OUT/"*.AppImage "$OUT/"*.deb "$OUT/"*.rpm
