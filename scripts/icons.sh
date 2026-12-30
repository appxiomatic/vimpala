#!/bin/sh
# Renders the icons which the extension and the app's window need, from AppIcon.icon. Xcode builds the app's own icon from
# the same file, which you can edit in Icon Composer.
# Requires Xcode 26, and magick: brew install imagemagick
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

# The toolbar's icons. An amber dot means that some keys are left to the website, and gray that Vimpala is off there.
for size in 16 32 48; do
  icon="extension/icons/action_enabled_$size.png"
  render_app_icon "$size" "$size" "$icon"
  magick "$icon" -colorspace Gray -channel RGB -evaluate multiply 0.8 -evaluate add 18% +channel -colorspace sRGB \
    -strip "extension/icons/action_disabled_$size.png"
  radius=$((size * 22 / 100))
  center=$((size - radius - 1))
  magick "$icon" \
    \( -size "${size}x$size" xc:none -fill white -draw "circle $center,$center $center,$((size - 1))" \) \
    -compose DstOut -composite \
    \( -size "${size}x$size" xc:none -fill '#ff9f0a' \
    -draw "circle $center,$center $center,$((center + radius * 78 / 100))" \) \
    -compose Over -composite -strip "extension/icons/action_partial_$size.png"
done
