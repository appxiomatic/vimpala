#!/bin/sh
# Builds and runs the WebKit integration tests. An argument runs only the tests whose name contains it.
set -eu
cd "$(dirname "$0")/../.."
build=build/webkit-tests
mkdir -p "$build"

# Use Xcode even if xcode-select points at the command line tools.
if [ -z "${DEVELOPER_DIR:-}" ] && ! xcodebuild -version >/dev/null 2>&1; then
  DEVELOPER_DIR=$(ls -d /Applications/Xcode*.app | tail -1)/Contents/Developer
  export DEVELOPER_DIR
fi

xcrun swiftc -swift-version 5 -target "$(uname -m)-apple-macos15.4" -o "$build/tests" \
  tests/webkit/main.swift tests/webkit/Browser.swift \
  "xcode/Vimpala/Vimpala Extension/SafariWebExtensionHandler.swift"

port=8931
python3 -m http.server --bind 127.0.0.1 --directory tests/webkit/fixtures "$port" >/dev/null 2>&1 &
server=$!
trap 'kill $server' EXIT
sleep 0.5
"$build/tests" "$PWD/extension" "http://127.0.0.1:$port/" "$@"
