<img src="xcode/Vimpala/Vimpala/Resources/Icon.png" width="128" alt="Vimpala's icon: an impala balancing a compass, with h, j, k and l as its points">

# Vimpala

Browse Safari from the keyboard. Vimpala scrolls, opens links, switches tabs and searches, without the mouse, and it looks
at home on your Mac.

**It only works in Safari, on the Mac.** For Chrome, Edge or Firefox, there's [Vimium](https://github.com/philc/vimium).

It's inspired by Vimium, and adapted to Apple's style.

![Every link on a page has a label with a letter](app-store/screenshots/1.png)

- **Leap to any link.** Press `f`, and every link gets a label. Type the label to open it.
- **One field for everything.** Press `o` for addresses, searches and open tabs. It works like Spotlight.
- **Yours.** Choose from ten color themes for light and dark mode, such as Catppuccin, Nord and Sakura. Change any key.
- **Considerate.** Turn it off on a website, or leave only some keys to it.
- **Private.** No analytics, no accounts and no server. What you do stays on your Mac.

## The keys

Press `?` on any page to see them all. The essentials:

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

A short interactive tour opens when you first turn on Vimpala. To see it again, click Vimpala's icon in Safari's toolbar and
choose How to Use Vimpala.

## Installing

Requires macOS 14 and Safari 18.4.

1. Download the zip file from the [latest release](https://github.com/appxiomatic/vimpala/releases/latest), and
   open it.
2. Move Vimpala to your Applications folder, and open it from there.
3. Click Open Safari Settings. Turn on the extension, and allow it on every website.
4. Reload any pages which were already open.

The download is signed by Appxiomatic LLC and notarized by Apple. It doesn't update itself. To update, quit
Safari and replace the app with the new version.

## Good to know

- No extension can run on Safari's own pages, such as the Start Page.
- Safari doesn't tell extensions which search engine you use, so choose yours in Vimpala's settings.
- Safari doesn't share its history or bookmarks with extensions. Vimpala can remember the pages you visit, if you turn
  that on. The list stays on this Mac, never includes private windows, and can be cleared in the settings.
- `X` reopens tabs which were closed while Vimpala was running, without their back and forward history.
- Moving tabs (`<<`, `>>`, `W`) needs Safari 27.
- Settings don't sync between Macs. You can back them up to a file, and import backups from Vimium.

## Help and privacy

See [Support](SUPPORT.md) and the [privacy policy](PRIVACY.md).

## Building it

Requires macOS 14, Safari 18.4 and Xcode.

1. Open `xcode/Vimpala/Vimpala.xcodeproj`. For both targets, choose your team in Signing & Capabilities.
2. Run the Vimpala scheme, and click Open Safari Settings in its window.
3. Turn on the extension, and allow it on every website. It can't handle keys on websites where it isn't
   allowed.

Running from Xcode makes a test build. It's a separate app and extension called Vimpala Dev, with its own settings, so
it can be installed next to Vimpala. Turn off one of the two in Safari, or both respond to every key.
`scripts/dev.sh` makes the same build without opening Xcode, at `build/dev/Vimpala Dev.app`.

The Xcode project uses the files in `extension/` directly. After changing them, run the app again.

## Tests

GitHub Actions runs both kinds for every pull request and every push to `main`.

- `npm test` runs the unit tests. This needs Node.js, which downloads Deno.
- `npm run test:webkit` presses real keys in real pages, with the extension running in WebKit. It uses its own
  small browser and clipboard, so it doesn't affect your Safari. This needs macOS 15.4 and Xcode.
  `npm run test:webkit -- Vomnibar` runs only the tests with "Vomnibar" in their name.

The second kind can't cover what belongs to Safari itself: its permission prompts, its popup blocker, and its
settings.

## Releasing

Releases are built on the maintainer's Mac: `scripts/release.sh` tests, builds, signs and notarizes the last commit. See
[the release skill](.claude/skills/release/SKILL.md) for the steps, and what to do when it fails.

## Renaming

    scripts/rename.sh NewName [com.example.newname]

This also changes the bundle identifiers, which are permanent once the app is on the App Store. To change the
icons, edit `AppIcon.icon` in Icon Composer (it comes with Xcode), then run `scripts/icons.sh`.

## Licence

MIT, except for the photos of impalas, which are by Charles J. Sharp and CC BY-SA 4.0. See `MIT-LICENSE.txt` and `CREDITS`. [UPSTREAM.md](UPSTREAM.md) describes how the code relates to Vimium's.
[Vimari](https://github.com/televator-apps/vimari) was an inspiration too.
