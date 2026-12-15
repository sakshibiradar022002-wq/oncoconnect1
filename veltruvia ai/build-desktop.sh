#!/bin/bash
# Build Windows Setup.exe + portable ZIP for all four VELTRUVIA apps.
# Runs from a clean dist-desktop so no stale partial file gets staged.
set -u
ROOT=/workspace/chats/e0be07c57a0a6d3b6d783b6c
APP="$ROOT/VELTRUVIA Server/resources/app"
STAGE="$ROOT/artifacts/v2.6.8"
LOG=/tmp/desktop.log
mkdir -p "$STAGE"
: > "$LOG"
cd "$APP" || exit 1

echo "=== npm ci $(date +%H:%M:%S)" >> "$LOG"
npm ci --no-audit --no-fund >> "$LOG" 2>&1
echo "--- npm ci exit=$?" >> "$LOG"

rm -rf dist-desktop

stage() {
  product="$1"; label="$2"
  for f in dist-desktop/"$product Setup"*.exe; do
    [ -f "$f" ] && cp -f "$f" "$STAGE/VELTRUVIA-$label-Setup.exe"
  done
  for f in dist-desktop/"$product"-*win.zip; do
    [ -f "$f" ] && cp -f "$f" "$STAGE/VELTRUVIA-$label-Portable.zip"
  done
  [ -f dist-desktop/latest.yml ] && cp -f dist-desktop/latest.yml "$STAGE/latest-$label.yml"
  rm -f dist-desktop/latest.yml
  rm -rf dist-desktop/win-unpacked
  find dist-desktop -name '*.blockmap' -delete 2>/dev/null
  echo "=== staged $label $(date +%H:%M:%S)" >> "$LOG"
  ls -la "$STAGE" >> "$LOG"
}

build_one() {
  cfg="$1"; product="$2"; label="$3"
  echo "=== build $product $(date +%H:%M:%S)" >> "$LOG"
  npx electron-builder --win nsis zip -c.compression=normal \
    --config "electron/$cfg" --publish never >> "$LOG" 2>&1
  echo "=== $product exit=$?" >> "$LOG"
  stage "$product" "$label"
}

build_one electron-builder-server.json  "VELTRUVIA Server"  Server
build_one electron-builder-doctor.json  "VELTRUVIA Doctor"  Doctor
build_one electron-builder-patient.json "VELTRUVIA Patient" Patient
build_one electron-builder-lab.json     "VELTRUVIA Lab"     Lab

echo "=== DESKTOP DONE $(date +%H:%M:%S)" >> "$LOG"
ls -la "$STAGE" >> "$LOG"
