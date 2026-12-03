#!/bin/bash
# Build the signed Lab APK, then verify both APK signatures.
set -u
ROOT=/workspace/chats/e0be07c57a0a6d3b6d783b6c
LOG=/tmp/apk-lab.log
: > "$LOG"
export JAVA_HOME=/tmp/jdk
export ANDROID_HOME=/tmp/android-sdk
export ANDROID_SDK_ROOT=/tmp/android-sdk
export PATH="$JAVA_HOME/bin:$PATH"
export VELTRUVIA_KEYSTORE="$ROOT/veltruvia-release.keystore"
export VELTRUVIA_KEYSTORE_PASSWORD="$(cat "$ROOT/.keystore-pass")"

cd "$ROOT/mobile/lab" || exit 1
echo "=== npm ci $(date +%H:%M:%S)" >> "$LOG"
npm ci --no-audit --no-fund >> "$LOG" 2>&1
echo "--- npm ci exit=$?" >> "$LOG"
printf 'sdk.dir=/tmp/android-sdk\n' > android/local.properties
chmod +x android/gradlew

cd "$ROOT" || exit 1
echo "=== build lab $(date +%H:%M:%S)" >> "$LOG"
node scripts/build-apk.mjs lab --release >> "$LOG" 2>&1
echo "--- build lab exit=$?" >> "$LOG"

APK="$ROOT/mobile/lab/android/app/build/outputs/apk/release/app-release.apk"
if [ -f "$APK" ]; then
  cp -f "$APK" "$ROOT/artifacts/v2.6.8/VELTRUVIA-Lab.apk"
  echo "=== copied lab apk" >> "$LOG"
fi

echo "=== VERIFY $(date +%H:%M:%S)" >> "$LOG"
AS="$ANDROID_HOME/build-tools/35.0.0/apksigner"
for f in "$ROOT/artifacts/v2.6.8/VELTRUVIA-Patient.apk" "$ROOT/artifacts/v2.6.8/VELTRUVIA-Lab.apk"; do
  [ -f "$f" ] || continue
  echo "--- $f" >> "$LOG"
  "$AS" verify --print-certs "$f" >> "$LOG" 2>&1
  echo "--- apksigner exit=$?" >> "$LOG"
done
echo "=== LAB DONE $(date +%H:%M:%S)" >> "$LOG"
ls -la "$ROOT/artifacts/v2.6.8" >> "$LOG"
