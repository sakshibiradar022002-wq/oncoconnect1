#!/bin/bash
# Build NSIS Setup.exe for all four apps using electron-builder's portable wine toolset.
set -u
ROOT=/workspace/chats/e0be07c57a0a6d3b6d783b6c
APP="$ROOT/VELTRUVIA Server/resources/app"
STAGE="$ROOT/artifacts/v2.6.8"
LOG=/tmp/setups.log
mkdir -p "$STAGE"
: > "$LOG"
cd "$APP" || exit 1

build_one() {
  cfg="$1"; product="$2"; label="$3"
  echo "=== build $label $(date +%H:%M:%S)" >> "$LOG"
  npx electron-builder --win nsis \
    -c.compression=normal -c.toolsets.wine=1.0.1 \
    --config "electron/$cfg" --publish never >> "$LOG" 2>&1
  echo "=== $label exit=$? $(date +%H:%M:%S)" >> "$LOG"
  for f in dist-desktop/"$product Setup"*.exe; do
    if [ -f "$f" ]; then
      cp -f "$f" "$STAGE/VELTRUVIA-$label-Setup.exe"
      echo "=== staged $(basename "$f") -> VELTRUVIA-$label-Setup.exe ($(stat -c%s "$f") bytes)" >> "$LOG"
    fi
  done
  [ -f dist-desktop/latest.yml ] && cp -f dist-desktop/latest.yml "$STAGE/latest-$label.yml"
  rm -f dist-desktop/latest.yml
  rm -rf dist-desktop/win-unpacked
  find dist-desktop -name '*.blockmap' -delete 2>/dev/null
}

build_one electron-builder-server.json  "VELTRUVIA Server"  Server
build_one electron-builder-doctor.json  "VELTRUVIA Doctor"  Doctor
build_one electron-builder-patient.json "VELTRUVIA Patient" Patient
build_one electron-builder-lab.json     "VELTRUVIA Lab"     Lab

echo "=== SETUPS DONE $(date +%H:%M:%S)" >> "$LOG"
ls -la "$STAGE" >> "$LOG"
