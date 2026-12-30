#!/bin/sh
# Renders the icons which the extension and the app's window need. The app's own icon is AppIcon.icon, which Xcode
# builds, and which you can edit in Icon Composer. The toolbar's icons are in icons-src/.
# Requires Xcode 26, and rsvg-convert and magick: brew install librsvg imagemagick
set -eu
cd "$(dirname "$0")/.."
app=$(ls -d xcode/*/*/AppIcon.icon | head -1)

# Use Xcode even if xcode-select points at the command line tools.
if [ -z "${DEVELOPER_DIR:-}" ] && ! xcodebuild -version > /dev/null 2>&1; then
  DEVELOPER_DIR=$(ls -d /Applications/Xcode*.app | tail -1)/Contents/Developer
fi
ictool="${DEVELOPER_DIR:-$(xcode-select -p)}/../Applications/Icon Composer.app/Contents/Executables/ictool"

# Usage: render_app_icon <size> <size without the margin> <file>
render_app_icon() {
  "$ictool" "$app" --export-image --output-file "$3" --platform macOS --rendition Default \
    --width "$2" --height "$2" --scale 1 > /dev/null
  magick "$3" -profile "/System/Library/ColorSync/Profiles/sRGB Profile.icc" -background none -gravity center -extent "$1x$1" -strip "$3"
}

# Icons on the Mac have a margin, except for the smallest one, which needs all of its pixels.
render_app_icon 16 16 extension/icons/icon16.png
render_app_icon 48 40 extension/icons/icon48.png
render_app_icon 128 104 extension/icons/icon128.png
render_app_icon 256 206 "$(dirname "$app")/Resources/Icon.png"

for state in enabled partial disabled; do
  for size in 16 32; do
    rsvg-convert -w "$size" -h "$size" "icons-src/action_$state.svg" -o "extension/icons/action_${state}_$size.png"
  done
done
