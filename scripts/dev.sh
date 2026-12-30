#!/bin/bash
# Builds build/dev/Vimpala Dev.app, for testing. It's a separate app and extension from Vimpala, so both can be
# installed. Needs Xcode, and the team's Apple Development certificate in the keychain.
set -euo pipefail
cd "$(dirname "$0")/.."

# Use Xcode even if xcode-select points at the command line tools.
if [[ -z ${DEVELOPER_DIR:-} ]] && ! xcodebuild -version > /dev/null 2>&1; then
  DEVELOPER_DIR=$(ls -d /Applications/Xcode*.app | tail -1)/Contents/Developer
  export DEVELOPER_DIR
fi

work=$(mktemp -d)
built="$work/Build/Products/Debug/Vimpala Dev.app"
app="build/dev/Vimpala Dev.app"
lsregister=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
# Otherwise Safari may load the extension from this copy instead of the installed app.
cleanup() {
  "$lsregister" -u "$built" > /dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

xcodebuild -quiet -project xcode/Vimpala/Vimpala.xcodeproj -scheme Vimpala -configuration Debug \
  -destination 'platform=macOS' -derivedDataPath "$work" build

codesign --verify --deep --strict "$built"
mkdir -p build/dev
rm -rf "$app"
ditto "$built" "$app"
echo "Built $app"
