#!/bin/sh
# Renames the extension: its display name, files, Xcode project and bundle identifiers.
# Usage: scripts/rename.sh NewName [bundle.identifier]
#
# Once the app is on the App Store its bundle identifier can't change, so do this before.
set -eu
cd "$(dirname "$0")/.."

new=${1:?Usage: scripts/rename.sh NewName [bundle.identifier]}
case $new in *[!A-Za-z0-9]*|[0-9]*) echo "The name must consist of letters and digits." >&2; exit 1;; esac
old=$(sed -n 's/^  "name": "\(.*\)",$/\1/p' extension/manifest.json)
lower() { printf %s "$1" | tr '[:upper:]' '[:lower:]'; }
old_lower=$(lower "$old")
new_lower=$(lower "$new")
project=$(ls -d xcode/*/*.xcodeproj)/project.pbxproj
old_id=$(sed -n 's/.*PRODUCT_BUNDLE_IDENTIFIER = "*\([^";]*\)\.Extension"*;.*/\1/p' "$project" | grep -v '\.dev$' | head -1)
new_id=${2:-${old_id%.*}.$new_lower}

# Contents. The placeholder keeps a new identifier from being changed by the other replacements.
export old new old_lower new_lower old_id new_id
find . \( -name build -o -name node_modules -o -name .git -o -name xcuserdata \) -prune -o -type f -print0 |
  xargs -0 grep -lIZ -i -e "$old" --null |
  xargs -0 perl -pi -e '
    s/\Q$ENV{old_id}\E(?![A-Za-z0-9-])/\0ID\0/g;
    s/\Q$ENV{old}\E/$ENV{new}/g;
    s/\Q$ENV{old_lower}\E/$ENV{new_lower}/g;
    s/\0ID\0/$ENV{new_id}/g;'

# File names, deepest first.
find xcode extension tests -depth -name "*$old*" ! -path '*/xcuserdata/*' | while IFS= read -r path; do
  mv "$path" "$(dirname "$path")/$(basename "$path" | sed "s/$old/$new/g")"
done

echo "Renamed $old to $new, with the bundle identifier $new_id."
