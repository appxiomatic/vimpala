# Vimpala

A Safari Web Extension for macOS with an app around it. It's inspired by Vimium, and began as a fork of it. [README.md](README.md) covers building and
using it, and [UPSTREAM.md](UPSTREAM.md) how it differs from Vimium, and WebKit's quirks. Read that before changing
`extension/`.

- `extension/`: the extension. The Xcode project uses these files directly.
- `xcode/`: the app, and the native code for the clipboard.
- `tests/`: the unit tests, and the WebKit tests in `tests/webkit/`.
- `scripts/`: building releases, on this Mac. `.github/workflows/`: running the tests on GitHub, and
  publishing the website.
- `website/`: the website, https://vimpala.app. Plain files, without a build step. `scripts/videos/record.sh` records its
  videos, with real keys in the real extension. Record them again when the design changes.
- `app-store/`: the App Store's listing.

## Tests

- `npm test`: the unit tests. Quick.
- `npm run test:webkit`: real keys in real pages. Needs Xcode, and takes about half a minute. Add `-- <text>` to run only
  the tests with that in their name.

Key presses reach a page some time after they're sent. In the WebKit tests, wait for their effect with `waitUntil`
rather than checking it at once, or the test fails on slow machines.

## Releasing

Follow [the release skill](.claude/skills/release/SKILL.md). It also covers failed builds and certificates.

## Publishing the website

Pushing a change in `website/` to `main` publishes it. Follow [the website skill](.claude/skills/website/SKILL.md). It also
covers the domain, its DNS records and its certificate.
