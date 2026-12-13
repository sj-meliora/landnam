#!/usr/bin/env bash
# 웹 빌드(dist)를 안드로이드 앱 파일(APK)로 포장한다 (DP-8).
# Gradle 없이 안드로이드 SDK의 도구만 쓴다. 쓰는 법: android/build.sh <판 번호> <판 이름> <결과 파일>
# 먼저 `npm run build`로 dist를 만들어 두어야 한다. ANDROID_HOME이 SDK를 가리켜야 한다.
set -euo pipefail

CODE=$1
NAME=$2
OUT=$(realpath -m "$3")
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(dirname "$HERE")
MIN_SDK=26

# 설치된 것 가운데 가장 새 도구와 플랫폼을 쓴다. 미리보기판처럼 이름이 숫자가 아닌 것은 뺀다.
TOOLS=$(ls -d "$ANDROID_HOME"/build-tools/* | grep -E '/[0-9.]+$' | sort -V | tail -1)
PLATFORM=$(ls -d "$ANDROID_HOME"/platforms/android-* | grep -E 'android-[0-9]+$' | sort -V | tail -1)
TARGET_SDK=${PLATFORM##*-}
echo "build-tools: $TOOLS / platform: $PLATFORM"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$WORK/res/mipmap" "$WORK/assets" "$WORK/classes" "$WORK/dex"
cp "$ROOT/public/icon-512.png" "$WORK/res/mipmap/ic_launcher.png"
cp -r "$ROOT/dist" "$WORK/assets/www"

"$TOOLS/aapt2" compile --dir "$WORK/res" -o "$WORK/res.zip"
"$TOOLS/aapt2" link -o "$WORK/app.apk" -I "$PLATFORM/android.jar" \
  --manifest "$HERE/AndroidManifest.xml" -A "$WORK/assets" -0 arsc \
  --min-sdk-version $MIN_SDK --target-sdk-version "$TARGET_SDK" \
  --version-code "$CODE" --version-name "$NAME" "$WORK/res.zip"

javac -source 11 -target 11 -Xlint:-options -cp "$PLATFORM/android.jar" -d "$WORK/classes" \
  $(find "$HERE/src" -name '*.java')
"$TOOLS/d8" --lib "$PLATFORM/android.jar" --min-api $MIN_SDK --output "$WORK/dex" \
  $(find "$WORK/classes" -name '*.class')
(cd "$WORK/dex" && zip -q "$WORK/app.apk" classes.dex)

"$TOOLS/zipalign" -f 4 "$WORK/app.apk" "$WORK/aligned.apk"
# 서명 열쇠는 저장소에 공개되어 있다. 설치한 앱 위에 새 판을 덮어 설치하려면 열쇠가 늘 같아야 하기 때문이다.
"$TOOLS/apksigner" sign --ks "$HERE/preview.keystore" --ks-pass pass:landnam --ks-key-alias preview \
  --out "$OUT" "$WORK/aligned.apk"
"$TOOLS/apksigner" verify --print-certs "$OUT" | head -2
ls -l "$OUT"
