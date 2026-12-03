#!/bin/bash
# Build both signed release APKs in this Linux VM.
set -u
ROOT=/workspace/chats/e0be07c57a0a6d3b6d783b6c
export JAVA_HOME=/tmp/jdk
export ANDROID_HOME=/tmp/android-sdk
export ANDROID_SDK_ROOT=/tmp/android-sdk
export PATH="$JAVA_HOME/bin:$PATH"
export VELTRUVIA_KEYSTORE="$ROOT/veltruvia-release.keystore"
export VELTRUVIA_KEYSTORE_PASSWORD="$(cat "$ROOT/.keystore-pass")"
LOG=/tmp/build-apks.log
: > "$LOG"
cd "$ROOT" || exit 1

for app in patient lab; do
  cd "$ROOT/mobile/$app" || exit 1
  echo "=== npm ci $app $(date +%H:%M:%S)" >> "$LOG"
  npm ci --no-audit --no-fund >> "$LOG" 2>&1
  echo "--- npm ci $app exit=$?" >> "$LOG"
  if [ ! -d android ]; then
    echo "=== cap add android $app" >> "$LOG"
    npx cap add android >> "$LOG" 2>&1
    echo "--- cap add $app exit=$?" >> "$LOG"
  fi
  printf 'sdk.dir=/tmp/android-sdk\n' > android/local.properties
  chmod +x android/gradlew 2>/dev/null
done

cd "$ROOT" || exit 1
for app in patient lab; do
  echo "=== build-apk $app $(date +%H:%M:%S)" >> "$LOG"
  node scripts/build-apk.mjs "$app" --release >> "$LOG" 2>&1
  echo "--- build-apk $app exit=$?" >> "$LOG"
done

mkdir -p "$ROOT/artifacts/v2.6.8"
cp -f mobile/patient/android/app/build/outputs/apk/release/app-release.apk "$ROOT/artifacts/v2.6.8/VELTRUVIA-Patient.apk" >> "$LOG" 2>&1
cp -f mobile/lab/android/app/build/outputs/apk/release/app-release.apk "$ROOT/artifacts/v2.6.8/VELTRUVIA-Lab.apk" >> "$LOG" 2>&1
echo "=== APKS DONE $(date +%H:%M:%S)" >> "$LOG"
ls -la "$ROOT/artifacts/v2.6.8" >> "$LOG"
