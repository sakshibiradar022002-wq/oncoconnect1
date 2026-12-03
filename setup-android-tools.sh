#!/bin/bash
# Reinstall the JDK + Android SDK in /tmp (the cloud restore removed them).
set -u
LOG=/tmp/tools.log
: > "$LOG"
cd /tmp || exit 1

echo "=== jdk $(date +%H:%M:%S)" >> "$LOG"
curl -fsSL -o /tmp/jdk.tar.gz \
  "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse?project=jdk" >> "$LOG" 2>&1
mkdir -p /tmp/jdk && tar xzf /tmp/jdk.tar.gz -C /tmp/jdk --strip-components=1 >> "$LOG" 2>&1
rm -f /tmp/jdk.tar.gz
/tmp/jdk/bin/java -version >> "$LOG" 2>&1
echo "--- jdk exit=$?" >> "$LOG"

echo "=== sdk $(date +%H:%M:%S)" >> "$LOG"
curl -fsSL -o /tmp/cmdtools.zip \
  "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" >> "$LOG" 2>&1
mkdir -p /tmp/android-sdk/cmdline-tools
cd /tmp/android-sdk/cmdline-tools || exit 1
unzip -q -o /tmp/cmdtools.zip >> "$LOG" 2>&1
rm -rf latest
mv cmdline-tools latest 2>/dev/null
cd /tmp || exit 1

export JAVA_HOME=/tmp/jdk
export PATH="$JAVA_HOME/bin:$PATH"
SDKM=/tmp/android-sdk/cmdline-tools/latest/bin/sdkmanager
yes | "$SDKM" --sdk_root=/tmp/android-sdk --licenses >> "$LOG" 2>&1
"$SDKM" --sdk_root=/tmp/android-sdk "platform-tools" "platforms;android-35" "build-tools;35.0.0" >> "$LOG" 2>&1
echo "--- sdk exit=$?" >> "$LOG"
rm -f /tmp/cmdtools.zip
echo "=== TOOLS DONE $(date +%H:%M:%S)" >> "$LOG"
