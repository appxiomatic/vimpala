#!/bin/bash
# Builds build/release/Vimpala-<version>.zip for downloading outside the App Store: signed with the team's
# Developer ID, and notarized by Apple. Publishes nothing.
#
# It tests and builds a fresh copy of the last commit, so uncommitted changes and stray files can't get into a release.
#
# Needs Xcode, signed in to the team's account. Or, to do without the account: the Developer ID certificate in the
# keychain, and an App Store Connect API key, in APPLE_API_KEY_PATH, APPLE_API_KEY_ID and APPLE_API_ISSUER_ID.
set -euo pipefail
cd "$(dirname "$0")/.."

# Use Xcode even if xcode-select points at the command line tools.
if [[ -z ${DEVELOPER_DIR:-} ]] && ! xcodebuild -version > /dev/null 2>&1; then
  DEVELOPER_DIR=$(ls -d /Applications/Xcode*.app | tail -1)/Contents/Developer
  export DEVELOPER_DIR
fi

repo=$PWD
work=$(mktemp -d)
lsregister=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
# Otherwise Safari may load the extension from one of these copies instead of the installed app.
cleanup() {
  find "$work" -name Vimpala.app -prune -exec "$lsregister" -u {} \; > /dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
git clone -q "$repo" "$work/source"
cd "$work/source"
commit=$(git rev-parse HEAD)

version=$(sed -n 's/.*MARKETING_VERSION = \(.*\);/\1/p' xcode/Vimpala/Vimpala.xcodeproj/project.pbxproj | sort -u)
[[ $version =~ ^[0-9.]+$ ]] || { echo "The targets' versions differ: $version" >&2; exit 1; }
archive=$work/Vimpala.xcarchive

build() {
  xcodebuild -quiet -project xcode/Vimpala/Vimpala.xcodeproj -scheme Vimpala -configuration Release \
    -destination 'generic/platform=macOS' -derivedDataPath "$work/derived" -archivePath "$archive" "$@" archive
}

build_with_api_key() {
  build CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Developer ID Application" OTHER_CODE_SIGN_FLAGS=--timestamp
  mkdir "$work/app"
  ditto "$archive/Products/Applications/Vimpala.app" "$work/app/Vimpala.app"

  echo "Sending it to Apple to be notarized"
  local key=(--key "$APPLE_API_KEY_PATH" --key-id "$APPLE_API_KEY_ID" --issuer "$APPLE_API_ISSUER_ID")
  local id status
  ditto -c -k --keepParent "$work/app/Vimpala.app" "$work/upload.zip"
  # notarytool can succeed even when Apple rejects the app, so check the status itself.
  xcrun notarytool submit "$work/upload.zip" "${key[@]}" --wait --timeout 30m --output-format plist \
    > "$work/notary.plist" || { cat "$work/notary.plist" >&2; exit 1; }
  status=$(plutil -extract status raw "$work/notary.plist")
  if [[ $status != Accepted ]]; then
    echo "Notarization: $status" >&2
    id=$(plutil -extract id raw "$work/notary.plist")
    xcrun notarytool log "$id" "${key[@]}" >&2 || true
    exit 1
  fi
  xcrun stapler staple -q "$work/app/Vimpala.app"
}

build_with_account() {
  build -allowProvisioningUpdates

  echo "Sending it to Apple to be notarized"
  xcodebuild -exportArchive -archivePath "$archive" -exportPath "$work/upload" \
    -exportOptionsPlist scripts/developer-id.plist -allowProvisioningUpdates > "$work/upload.log" 2>&1 ||
    { cat "$work/upload.log" >&2; exit 1; }

  for attempt in {1..60}; do
    xcodebuild -exportNotarizedApp -archivePath "$archive" -exportPath "$work/app" > "$work/notary.log" 2>&1 && break
    [[ $attempt -lt 60 ]] || { cat "$work/notary.log" >&2; exit 1; }
    sleep 20
  done
}

echo "Testing $version, commit $commit"
npm test > "$work/test.log" 2>&1 || { cat "$work/test.log" >&2; exit 1; }
npm run test:webkit > "$work/test.log" 2>&1 || { cat "$work/test.log" >&2; exit 1; }

echo "Building"
if [[ -n ${APPLE_API_KEY_PATH:-} ]]; then build_with_api_key; else build_with_account; fi

app=$work/app/Vimpala.app
codesign --verify --deep --strict "$app"
xcrun stapler validate -q "$app"
spctl -a -t exec "$app"
mkdir -p "$repo/build/release"
zip=$repo/build/release/Vimpala-$version.zip
rm -f "$zip"
ditto -c -k --sequesterRsrc --keepParent "$app" "$zip"
shasum -a 256 "$zip"
