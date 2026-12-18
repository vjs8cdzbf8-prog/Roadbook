#!/bin/bash
# Bouwt Roadbook.app (met de timer-widget) in mac-app/build. Daarna: open build/Roadbook.app
# Nodig: Xcode, met de licentie aanvaard (sudo xcodebuild -license accept).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf build
mkdir -p build

# icoon in alle maten
SET=build/AppIcon.iconset
mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s AppIcon-1024.png --out "$SET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) AppIcon-1024.png --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o AppIcon.icns
rm -rf "$SET"

# app en widget (Intel en Apple-chip), ondertekend om op deze Mac te draaien
xcodebuild -project Roadbook.xcodeproj -target Roadbook -configuration Release \
  SYMROOT="$PWD/build/xc" OBJROOT="$PWD/build/xc/obj" ARCHS="arm64 x86_64" -quiet build
cp -R build/xc/Release/Roadbook.app build/
echo "Klaar: $(pwd)/build/Roadbook.app"
