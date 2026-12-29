# Vimpala

A Safari Web Extension for macOS: a fork of Vimium with an app around it. [README.md](README.md) covers building and
using it, and [UPSTREAM.md](UPSTREAM.md) how it differs from Vimium, and WebKit's quirks. Read that before changing
`extension/`.

- `extension/`: the extension. The Xcode project uses these files directly.
- `xcode/`: the app, and the native code for the clipboard.
- `tests/`: the unit tests, and the WebKit tests in `tests/webkit/`.
- `scripts/`, `.github/workflows/`: building releases.
- `app-store/`: the App Store's listing.

## Tests

- `npm test`: the unit tests. Quick.
- `npm run test:webkit`: real keys in real pages. Needs Xcode, and takes about half a minute. Add `-- <text>` to run only
  the tests with that in their name.

Key presses reach a page some time after they're sent. In the WebKit tests, wait for their effect with `waitUntil`
rather than checking it at once, or the test fails on slow machines.

## Releasing

Releases on GitHub are built, signed and notarized by GitHub Actions. Nothing is published until you publish the draft.

### Making a release

1. Set the new version in both places. The workflow only checks the first:
   - `MARKETING_VERSION` in the Xcode project, for both targets and both configurations.
   - `version` in `extension/manifest.json`.
2. Commit, push to `main`, and wait for the tests to pass.
3. Push the tag:

       git tag v1.2.3 && git push origin v1.2.3

4. Open the run in the Actions tab. Once the unit tests pass, click Review deployments, and approve `release`.
5. When it's finished, open the draft release. Edit the notes, download the zip file, and check that the app opens.
6. Publish the draft.

Push the tag before publishing. If a draft's tag doesn't exist, publishing creates it, which starts the workflow again.
Reject that run: it can't change a published release.

To try the process without a release, run the Release workflow by hand on `main`. It notarizes the app, but keeps
nothing, because anyone can download a public repository's artifacts.

### What the workflows do

| Workflow | Runs on | Does |
|---|---|---|
| `test.yml` | pull requests, pushes to `main` | the unit tests on Linux, and the WebKit tests on a Mac |
| `release.yml` | `v*` tags, or by hand | the unit tests on Linux, then waits for approval. Then, on one Mac: the WebKit tests, `scripts/release.sh`, and for a tag, the draft release |

The WebKit tests run before the steps which use secrets. Keep it that way.

### Building on your own Mac

`scripts/release.sh` makes `build/release/Vimpala-<version>.zip`, using the account which Xcode is signed in to. It
sends the app to Apple to be notarized, but publishes nothing. Use it if GitHub has no Macs free.

### Secrets

These are in the `release` environment. Don't add them to the repository's own secrets, where a workflow on any branch
could read them.

| Secret | Contents |
|---|---|
| `DEVELOPER_ID_P12` | the Developer ID Application certificate and its private key, in base64 |
| `DEVELOPER_ID_P12_PASSWORD` | the password of that file |
| `APPLE_API_KEY` | the App Store Connect API key (`.p8`), used to notarize |
| `APPLE_API_KEY_ID` | its key ID |
| `APPLE_API_ISSUER_ID` | the issuer ID, shown above the list of keys |

To replace one, run `gh secret set NAME --env release`.

- **Certificate:** only the team's Account Holder can create one, at
  [Certificates](https://developer.apple.com/account/resources/certificates/add). Choose Developer ID Application, and
  G2 Sub-CA. Then export it from Keychain Access, with its private key, as a `.p12` file.
- **API key:** create a team key in App Store Connect, in Users and Access > Integrations. The Developer role is enough.
  It can only be downloaded once.

Keep copies in a password manager. Git ignores these files, but don't keep them in this folder. If one leaks, revoke it
with Apple and replace the secret. Revoking the certificate can stop apps signed with it from opening.

### Protections on GitHub

- **`release` environment:** only for `main` and `v*` tags. Every run needs approval, and administrators can't skip it.
- **`v*` tags:** only administrators can create, change or delete them.
- **`main`:** can't be deleted or force-pushed.
- **Secret scanning:** on, with push protection.

### When a run fails

- **"The job was not acquired by Runner of type hosted":** GitHub had no Mac free for 15 minutes. Choose Re-run failed
  jobs, and approve it again.
- **A WebKit test fails:** re-running uses the same commit, so it only helps if the failure was a matter of timing.
- **"The project's version isn't …":** the tag doesn't match `MARKETING_VERSION`.
- **Notarization fails:** Apple's log is in the output of Build and notarize. Also check that the account has no new
  agreements to accept.

### App Store

This is separate, and isn't automated. `app-store/` has the listing, the screenshots and `ExportOptions.plist`. Each
upload of the same version needs a higher `CURRENT_PROJECT_VERSION`.
