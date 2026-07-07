#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_SDK_DIR="$ROOT_DIR/rtc-android-sdk"
FLUTTER_ANDROID_DIR="$ROOT_DIR/funint--rtc/android"
FLUTTER_BRIDGE_AAR="$ROOT_DIR/funint--rtc/build/rtc_flutter_sdk/outputs/aar/rtc_flutter_sdk-release.aar"
DIST_AAR="$ROOT_DIR/dist/funint-flutter-sdk-release.aar"

"$ANDROID_SDK_DIR/gradlew" -p "$ANDROID_SDK_DIR" :rtc-default-sdk:assembleRelease
"$FLUTTER_ANDROID_DIR/gradlew" -p "$FLUTTER_ANDROID_DIR" :rtc_flutter_sdk:assembleRelease

mkdir -p "$ROOT_DIR/dist"
cp "$FLUTTER_BRIDGE_AAR" "$DIST_AAR"

printf 'Flutter bridge AAR: %s\n' "$DIST_AAR"
printf 'Native Android SDK AAR: %s\n' "$ANDROID_SDK_DIR/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar"
