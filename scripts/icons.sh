#!/bin/sh
# Renders the icons in icons-src/ to the sizes which the extension and the app need.
# Requires rsvg-convert: brew install librsvg
set -eu
cd "$(dirname "$0")/.."
render() { rsvg-convert -w "$2" -h "$2" "icons-src/$1.svg" -o "$3"; }

for size in 16 48 128; do render icon "$size" "extension/icons/icon$size.png"; done
for state in enabled partial disabled; do
  for size in 16 32; do render "action_$state" "$size" "extension/icons/action_${state}_$size.png"; done
done

app=$(ls -d xcode/*/*/Assets.xcassets | head -1)
for size in 16 32 128 256 512; do
  render icon "$size" "$app/AppIcon.appiconset/mac-icon-$size@1x.png"
  render icon "$((size * 2))" "$app/AppIcon.appiconset/mac-icon-$size@2x.png"
done
render icon 256 "$(dirname "$app")/Resources/Icon.png"
