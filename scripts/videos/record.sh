#!/bin/bash
# Records the website's videos, by day and by night, with the extension as it is now. Run it when the design changes.
# Needs Xcode, and ffmpeg: brew install ffmpeg
set -euo pipefail
cd "$(dirname "$0")/../.."

# Use Xcode even if xcode-select points at the command line tools.
if [[ -z ${DEVELOPER_DIR:-} ]] && ! xcodebuild -version > /dev/null 2>&1; then
  DEVELOPER_DIR=$(ls -d /Applications/Xcode*.app | tail -1)/Contents/Developer
  export DEVELOPER_DIR
fi
ffmpeg=$(command -v ffmpeg)
port=8974
work=$(mktemp -d)
trap 'kill "$server" 2> /dev/null || true; rm -rf "$work"' EXIT

xcrun swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos15.4" -o "$work/record" scripts/videos/main.swift \
  tests/webkit/Browser.swift "xcode/Vimpala/Vimpala Extension/SafariWebExtensionHandler.swift"
python3 -m http.server --bind 127.0.0.1 --directory scripts/videos/pages "$port" > /dev/null 2>&1 &
server=$!
sleep 1

recorders=()
for mode in light dark; do
  "$work/record" "$PWD/extension" "$work" "$mode" "$port" "$ffmpeg" "$PWD/scripts/videos/pages" &
  recorders+=($!)
done
for recorder in "${recorders[@]}"; do wait "$recorder"; done

for video in "$work"/*.mkv; do
  name=website/videos/$(basename "$video" .mkv)
  "$ffmpeg" -loglevel error -y -i "$video" -an -vf "scale=1440:-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p" \
    -c:v libx264 -crf 24 -preset slow -tune animation -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -movflags +faststart "$name.mp4"
  # Shown until the video plays, or instead of it.
  "$ffmpeg" -loglevel error -y -ss 2.3 -i "$video" -frames:v 1 -vf scale=1440:-2 -q:v 6 "$name.jpg"
done
ls -l website/videos
