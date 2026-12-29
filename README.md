# Vimpala

Browse Safari from the keyboard, in the spirit of Vim. This is a port of
[Vimium](https://github.com/philc/vimium) to a Safari Web Extension for macOS.

Press `?` on any page for the list of commands. The essentials:

| Keys | |
| --- | --- |
| `j` `k` `d` `u` `gg` `G` | scroll |
| `f` `F` | open a link in this tab, or in a new one |
| `o` `O` `T` | open a URL, a search or a tab |
| `/` `n` `N` | find |
| `H` `L` | go back and forward |
| `J` `K` `t` `x` `X` | previous, next, new, close, and restore tab |
| `yy` `p` `P` | copy this URL, open the copied one |
| `i` `Esc` | enter and leave insert mode |

## Installing

Requires macOS 14 and Safari 18.4.

1. Download the zip file from the [latest release](https://github.com/appxiomatic/vimpala/releases/latest), and
   open it.
2. Move Vimpala to your Applications folder, and open it from there.
3. Click the button in its window to open Safari's settings. Turn on the extension, and allow it on every website.
4. Reload any pages which were already open.

The download is signed by Appxiomatic LLC and notarized by Apple. It doesn't update itself. To update, quit
Safari and replace the app with the new version.

## Building it

Requires macOS 14, Safari 18.4 and Xcode.

1. Open `xcode/Vimpala/Vimpala.xcodeproj`. For both targets, choose your team in Signing & Capabilities.
2. Run the Vimpala scheme, and click the button in its window to open Safari's settings.
3. Turn on the extension, and allow it on every website. It can't handle keys on websites where it isn't
   allowed.

The Xcode project uses the files in `extension/` directly. After changing them, run the app again.

## Differences from Vimium

- Safari doesn't let extensions use bookmarks, so `b` and `B` are gone. So is `gs` (view source).
- Nor can they use the history. Instead, the extension can keep its own, if you turn that on in the options.
  It's stored on this Mac only, and never includes private windows.
- `X` reopens the URLs of tabs which were closed while the extension was running, without their
  back/forward history.
- Moving tabs (`<<`, `>>`, `W`) needs Safari 27.
- Set the default search engine in the options, because Safari doesn't reveal yours.
- Settings don't sync between Macs. You can back them up to a file, and restore backups from Vimium.
- No extension can run on Safari's own pages, such as the Start Page.

## Help and privacy

See [Support](SUPPORT.md) and the [privacy policy](PRIVACY.md).

## Tests

GitHub Actions runs both kinds for every pull request, every push to `main`, and every release.

- `npm test` runs the unit tests. This needs Node.js, which downloads Deno.
- `npm run test:webkit` presses real keys in real pages, with the extension running in WebKit. It uses its own
  small browser and clipboard, so it doesn't affect your Safari. This needs macOS 15.4 and Xcode.
  `npm run test:webkit -- Vomnibar` runs only the tests with "Vomnibar" in their name.

The second kind can't cover what belongs to Safari itself: its permission prompts, its popup blocker, and its
settings.

## Releasing

Pushing a tag such as `v1.0.0` makes GitHub Actions build the notarized zip file and attach it to a draft release.
The tag must match the version in the Xcode project. `scripts/release.sh` builds the same file on your Mac.
`app-store/` has the App Store's listing and export options.

## Renaming

    scripts/rename.sh NewName [com.example.newname]

This also changes the bundle identifiers, which are permanent once the app is on the App Store. To change the
icons, edit `icons-src/` and run `scripts/icons.sh`.

## Licence

MIT, as is Vimium. See `MIT-LICENSE.txt` and `CREDITS`. `UPSTREAM.md` describes how the code differs from
Vimium's. The project was also inspired by [Vimari](https://github.com/televator-apps/vimari).
