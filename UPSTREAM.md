# Relation to Vimium

`extension/` is a fork of Vimium 2.4.2, commit `e66c09c256da535eab0f292ac92a733d80ce68c1`. To make it easy to
bring in later changes, internal names such as the `vimium-` CSS classes are unchanged, and code for Safari is in
separate files where possible. To see what changed upstream since:

    git clone https://github.com/philc/vimium && cd vimium
    git diff e66c09c256da535eab0f292ac92a733d80ce68c1 -- background_scripts content_scripts lib pages

## Files which are new

- `background_scripts/native.js`: uses the clipboard through the app (`SafariWebExtensionHandler.swift`), because
  Safari only allows `navigator.clipboard` during a click or key press in the same page.
- `background_scripts/closed_tabs.js`: replaces `chrome.sessions`.
- `background_scripts/page_history.js`: replaces `chrome.history`. Off by default.
- `lib/themes.js`: the color themes. The hints' default colors are in here, rather than in the default of
  `userDefinedLinkHintCss` as in Vimium.
- `pages/how_to_use.html`, `how_to_use.css` and `how_to_use.js`: the tutorial. It opens once, after the first install.
- `pages/license.txt`: Vimium's licence, a copy of `MIT-LICENSE.txt`. The licence must be in the app too.
- `pages/new_tab.html`: replaces the page on vimium.github.io.
- `pages/text_field.js`: the Vomnibar's input.

## Files which are rewritten

- `pages/options.html`, `options.css` and `options.js`: the settings page. It has the same settings as Vimium's, plus
  the theme's, but applies them at once rather than with a Save button. The toolbar's popup and the reference of
  commands share its styles.
- `pages/action.html`, `action.css` and `action.js`: the toolbar's popup. It has a switch for the current website, rather
  than Vimium's editor of rules.
- `pages/help_dialog_page.html` and `help_dialog_page.css`: the help. Its script is Vimium's with small changes.
- `pages/glass.css`: the translucent material of the Vomnibar, the HUD, the help and the sidebars. The styles of those
  pages, and of `command_listing.html`, are rewritten too, with the system's fonts.

## Behaviour which differs

- Before the user types, the Vomnibar suggests recent tabs, and pages if they're remembered (`Omni` in `completers.js`).
  If there's nothing to suggest, it explains what to type (`renderGuide` in `vomnibar_page.js`).

## Behaviour of WebKit to keep in mind

- In a cross-origin iframe, such as the Vomnibar and the HUD, `focus()` does nothing until the user has
  interacted with the iframe. Placing the caret in a contenteditable element works, but not in an `<input>`. See
  `DomUtils.focusWhenShown`.
- An iframe which is loaded with `display: none` while the page is zoomed is drawn with the zoom applied twice. So
  the UI's iframes are hidden with `visibility: hidden`. See `vimium.css`.
- The ranges of a CSS highlight aren't repainted when it is deleted or replaced, only when it is cleared. See
  `matchHighlights` in `mode_find.js`.
- `backdrop-filter` in an iframe also blurs the page behind it, as long as the iframe is transparent. Don't set
  `color-scheme` on the root of such a page, because that can make it opaque.
- The stylesheets in the manifest win over `scripting.insertCSS` when their selectors are equally specific. See
  `winOverVimiumCss` in `themes.js`.
- Moving the focus to another frame clears the selection. See `HUD.hideFindMode`.
- Right after the extension is turned on, messages from a page can get no response. See `initializeFrame`.
- After `history.pushState`, `sender.tab.url` can be out of date, so the page sends its URL. There is no
  `webNavigation.onHistoryStateUpdated`, so we use the Navigation API and `tabs.onUpdated`.
- A synthetic click which opens a new tab can be blocked as a popup, so the background page opens those links.
- `storage.sync` is only local.
- `settingsFormatVersion` in `lib/settings.js` is Vimium's version, not ours, so that settings migrations and
  backups from Vimium work.
