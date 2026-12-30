---
name: release
description: Release a new version of Vimpala, built on this Mac and published on GitHub, or fix a release that failed. Use when asked to release, publish, tag, notarize or bump the version, when scripts/release.sh or the Tests workflow fails or is stuck, or when the signing certificate or the API key need replacing.
---

# Releasing Vimpala

`scripts/release.sh` tests, builds, signs and notarizes the app on this Mac. The zip file it makes is attached to a draft
release on GitHub, and the user publishes the draft.

**GitHub doesn't build releases.** Until version 1.0.0 it did, but we decided on 2026-12-30 to stop relying on it, because
releases took too long: jobs waited 15 to 25 minutes for a machine, and often never got one. Don't bring that workflow
back unless the user asks. GitHub Actions only runs the tests
and publishes the website.

## Rules

- Ask before pushing to `main` or pushing a tag, unless the user has just asked for it.
- Never publish the draft yourself, even though `gh` can. That's the user's check.
- Only attach the zip file which `scripts/release.sh` made from the tagged commit. Never attach a build from
  `scripts/dev.sh` or from Xcode.
- Never print, open or copy the certificate, its password or the API key. Give the user commands to run themselves.

## Steps

1. Set the new version in each of these. The script only checks the first:
   - `MARKETING_VERSION` in `xcode/Vimpala/Vimpala.xcodeproj/project.pbxproj`, which has it four times.
   - `version` in `extension/manifest.json`.
   - Version in `app-store/listing.md`.
2. Commit, and push to `main`. That starts the Tests workflow. Look at its result if there is one, but don't wait for a
   machine: the script runs the same tests.
3. Build it. This takes a few minutes, and sends the app to Apple:

       scripts/release.sh

   It uses a fresh copy of the last commit, so uncommitted changes aren't included. It prints the commit and the zip
   file's SHA-256.
4. Tag the commit which it printed, and push the tag:

       git tag v1.2.3 COMMIT && git push origin v1.2.3

   "Bypassed rule violations" is expected: only administrators can create these tags.
5. Write the notes, with the SHA-256 at the end, and create the draft:

       gh release create v1.2.3 build/release/Vimpala-1.2.3.zip --draft --verify-tag --title "Vimpala 1.2.3" --notes-file NOTES

6. Check that the digest of the file on GitHub matches the SHA-256:

       gh release view v1.2.3 --json isDraft,assets

7. Ask the user to download the zip file, check that the app works in Safari, and publish the draft.

If the code changes after step 3, build again. If the tag exists already, ask the user before moving it, and never move the
tag of a published release or replace its file. Release a new version instead.

## When it fails

- **A WebKit test fails:** don't assume that it's only flaky. Of the first three failures, two were tests which checked
  before the keys had arrived, and one was a real bug which lost keys. To reproduce a timing problem, run several copies
  of the tests at once, or add a delay to the code. That takes the whole Mac, so ask first.
- **Signing or the upload fails:** ask the user to check that Xcode is signed in to the team's account, in Xcode >
  Settings > Accounts. The script can also use an API key instead of the account. Its first lines explain how.
- **Notarization fails:** Apple's log is in the output. Also ask the user to check for new agreements to accept in their
  Apple Developer account.
- **The Tests workflow is cancelled after 15 minutes, "The job was not acquired by Runner of type hosted":** GitHub had no
  machine free. Nothing is wrong with the code. Run `gh run rerun RUN_ID --failed`, or leave it. Stay on `macos-26`: the
  user doesn't want to test on Intel.

## The certificate and the API key

The Developer ID Application certificate and its private key are in this Mac's keychain. Without them, nobody can release
from another Mac, so the user should keep a backup. No provisioning profiles are needed.

**To replace the certificate:** only the team's Account Holder can create one.

1. In Keychain Access, choose Certificate Assistant > Request a Certificate From a Certificate Authority, and save it to
   disk.
2. At https://developer.apple.com/account/resources/certificates/add choose Developer ID Application, then G2 Sub-CA, and
   upload the request.
3. Open the downloaded file. In Keychain Access, under My Certificates, check that it has a private key. To
   back it up, export it as a `.p12` file with a strong password.

**To replace the API key:** in App Store Connect, go to Users and Access > Integrations > Team Keys. The Developer role is
enough. The key can only be downloaded once, and its role can't be changed later. Revoke the old key once the new one
works.

Keep both in a password manager, not in this folder. If one leaks, revoke it with Apple. Revoking
the certificate can stop apps signed with it from opening.

## GitHub

- `test.yml` runs on pull requests and pushes to `main`. It has no secrets. Actions are pinned to commits, and Deno to a
  version in `package.json`.
- `v*` tags: only administrators can create, change or delete them.
- `main`: can't be deleted or force-pushed.
- Secret scanning is on, with push protection. It may not recognize a `.p12` file.
- The `release` environment and its secrets are left over from the old workflow. Nothing uses them.

## App Store

This is separate, and isn't automated. `app-store/` has the listing, the screenshots and `ExportOptions.plist`. Each upload
of the same version needs a higher `CURRENT_PROJECT_VERSION`.
