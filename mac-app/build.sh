#!/bin/bash
# Bouwt Roadbook.app in mac-app/build. Daarna: open build/Roadbook.app
set -euo pipefail
cd "$(dirname "$0")"
APP=build/Roadbook.app
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

xcrun swiftc -O -swift-version 5 -parse-as-library -target arm64-apple-macos13.0 \
  -o "$APP/Contents/MacOS/Roadbook" Roadbook/*.swift
cp Info.plist "$APP/Contents/Info.plist"

# icoon in alle maten
SET=build/AppIcon.iconset
mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s AppIcon-1024.png --out "$SET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) AppIcon-1024.png --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$SET"

codesign --force --sign - "$APP"
echo "Klaar: $(pwd)/$APP"
