---
name: release
description: Release a new version of Vimpala on GitHub, or fix a release that failed. Use when asked to release, publish, tag, notarize or bump the version, when the Release or Tests workflow fails or is stuck, or when the signing certificate, the API key or their secrets need replacing.
---

# Releasing Vimpala

Pushing a `v*` tag makes GitHub Actions test, build, sign and notarize the app, and attach the zip file to a draft
release. The user publishes the draft.

## Rules

- Ask before pushing to `main`, pushing a tag or starting a run, unless the user has just asked for it.
- Never approve the `release` environment or publish the draft yourself, even though `gh` can. Those are the user's checks.
- Never print, open or copy the certificate, its password or the API key. Give the user commands to run themselves.
- The repository is public, and so are its logs and artifacts. Don't upload builds as artifacts.

## Steps

1. Set the new version in both places. The workflow only checks the first:
   - `MARKETING_VERSION` in `xcode/Vimpala/Vimpala.xcodeproj/project.pbxproj`, which has it four times.
   - `version` in `extension/manifest.json`.
2. Commit, push to `main`, and wait for the Tests workflow to pass:

       gh run list --commit "$(git rev-parse HEAD)"

3. Optional: try everything without a release. This sends the app to Apple, but keeps nothing:

       gh workflow run release.yml --ref main

4. Check that the working tree is clean and `main` is pushed. Then push the tag:

       git tag v1.2.3 && git push origin v1.2.3

   "Bypassed rule violations" is expected: only administrators can create these tags.
5. When the unit tests have passed, the run's status is `waiting`. Give the user its link, and ask them to click Review
   deployments, select `release`, and click Approve and deploy.
6. Follow the run until it ends. With a Mac available, it takes about three minutes after the approval.
7. Check that the draft has the new file. Its digest must match the SHA-256 which Build and notarize printed:

       gh release view v1.2.3 --json isDraft,assets,body

   An existing draft for the tag keeps its notes, and only its zip file is replaced. A new draft gets generated notes, so
   offer to write better ones.
8. Ask the user to download the zip file, check that the app works in Safari, and publish the draft.

Push the tag before publishing. If a draft's tag doesn't exist, publishing creates it, which starts the workflow again.
Reject that run: it can't change a published release.

## When a run fails

Find the failed job, then read its annotations and its log:

    gh run view RUN_ID --json status,conclusion,jobs
    gh api repos/appxiomatic/vimpala/check-runs/JOB_ID/annotations --jq '.[].message'
    gh api repos/appxiomatic/vimpala/actions/jobs/JOB_ID/logs

- **Cancelled after 15 minutes, "The job was not acquired by Runner of type hosted":** GitHub had no Apple silicon Mac
  free. Nothing is wrong with the code. Run `gh run rerun RUN_ID --failed`. The user must approve it again.
  - Stay on `macos-26`. The user doesn't want to test on Intel.
  - Larger paid runners need the GitHub Team plan, are billed even for public repositories, and don't promise a shorter
    queue.
  - If it can't wait, use `scripts/release.sh`, below.
- **A WebKit test fails:** don't assume that it's only flaky. Of the first three failures, two were tests which checked
  before the keys had arrived, and one was a real bug which lost keys. To reproduce a timing problem, run several copies
  of the tests at once, or add a delay to the code. That takes the whole Mac, so ask first.
- **After pushing a fix:** start a new run. Re-running an old one uses its old commit. If the tag exists already, ask the
  user before moving it, and never move the tag of a published release.
- **"The project's version isn't ...":** the tag doesn't match `MARKETING_VERSION`.
- **Notarization fails:** Apple's log is in the output of Build and notarize. Also ask the user to check for new
  agreements to accept in their Apple Developer account.
- **"... is already published":** published releases aren't replaced. Release a new version.

## How the workflows are set up

- `test.yml` runs on pull requests and pushes to `main`. It has no secrets.
- `release.yml` runs the unit tests on Linux and waits for approval. Everything else is in one job, so that a release
  needs only one Mac. The WebKit tests come before the steps which use secrets, and must stay there.
- Actions are pinned to commits, and Deno to a version in `package.json`.
- No provisioning profiles are needed.

## Building on a Mac

`scripts/release.sh` makes `build/release/Vimpala-<version>.zip` with the account which Xcode is signed in to. It sends the
app to Apple to be notarized, but publishes nothing. The user can attach the file to the draft.

## Secrets

They belong in the `release` environment. In the repository's own secrets, a workflow on any branch could read them.

| Secret | Contents |
|---|---|
| `DEVELOPER_ID_P12` | the Developer ID Application certificate and its private key, in base64 |
| `DEVELOPER_ID_P12_PASSWORD` | the password of that file |
| `APPLE_API_KEY` | the App Store Connect API key (`.p8`), used to notarize |
| `APPLE_API_KEY_ID` | its key ID |
| `APPLE_API_ISSUER_ID` | the issuer ID, shown above the list of keys |

GitHub can't show or move a saved secret. The user sets them in their own terminal:

    base64 -i DeveloperID.p12 | gh secret set DEVELOPER_ID_P12 --env release
    gh secret set DEVELOPER_ID_P12_PASSWORD --env release
    gh secret set APPLE_API_KEY --env release < AuthKey_KEYID.p8
    gh secret set APPLE_API_KEY_ID --env release --body KEYID
    gh secret set APPLE_API_ISSUER_ID --env release

**To replace the certificate:** only the team's Account Holder can create one.

1. In Keychain Access, choose Certificate Assistant > Request a Certificate From a Certificate Authority, and save it to
   disk.
2. At https://developer.apple.com/account/resources/certificates/add choose Developer ID Application, then G2 Sub-CA, and
   upload the request.
3. Open the downloaded file. In Keychain Access, under My Certificates, check that it has a private key, and export it as a
   `.p12` file with a strong password.

**To replace the API key:** in App Store Connect, go to Users and Access > Integrations > Team Keys. The Developer role is
enough. The key can only be downloaded once, and its role can't be changed later. Revoke the old key once the new one
works.

Keep both in a password manager, not in this folder. If one leaks, revoke it with Apple and replace the secret. Revoking
the certificate can stop apps signed with it from opening.

## Protections on GitHub

- `release` environment: only `main` and `v*` tags can use it. Every run needs approval, and administrators can't skip it.
- `v*` tags: only administrators can create, change or delete them.
- `main`: can't be deleted or force-pushed.
- Secret scanning is on, with push protection. It may not recognize a `.p12` file.

## App Store

This is separate, and isn't automated. `app-store/` has the listing, the screenshots and `ExportOptions.plist`. Each upload
of the same version needs a higher `CURRENT_PROJECT_VERSION`.
