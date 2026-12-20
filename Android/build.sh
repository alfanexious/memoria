#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/37.0.0:/opt/homebrew/share/android-commandlinetools/cmdline-tools/latest/bin:$PATH"

cd "$ROOT/Web"
npx tauri android build --apk --target aarch64

KEYSTORE="$ROOT/Android/memoria-local-release.jks"
if [[ ! -f "$KEYSTORE" ]]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -v -keystore "$KEYSTORE" \
    -alias memoria -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass memoria2026 -keypass memoria2026 \
    -dname "CN=Memoria, O=Memoria, C=US"
fi

UNSIGNED="$ROOT/Web/src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk"
ALIGNED="$ROOT/Android/Memoria-arm64-aligned.apk"
OUT="$ROOT/Android/Memoria-arm64.apk"

zipalign -p -f 4 "$UNSIGNED" "$ALIGNED"
apksigner sign --ks "$KEYSTORE" --ks-key-alias memoria \
  --ks-pass pass:memoria2026 --key-pass pass:memoria2026 \
  --out "$OUT" "$ALIGNED"
rm -f "$ALIGNED" "$OUT.idsig"
apksigner verify --verbose "$OUT"
ls -lh "$OUT"
