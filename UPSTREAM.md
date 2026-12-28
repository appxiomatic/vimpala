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
- `pages/new_tab.html`: replaces the page on vimium.github.io.
- `pages/text_field.js`: the Vomnibar's input.

## Behaviour of WebKit to keep in mind

- In a cross-origin iframe, such as the Vomnibar and the HUD, `focus()` does nothing until the user has
  interacted with the iframe. Placing the caret in a contenteditable element works, but not in an `<input>`. See
  `DomUtils.focusWhenShown`.
- An iframe which is loaded with `display: none` while the page is zoomed is drawn with the zoom applied twice. So
  the UI's iframes are hidden with `visibility: hidden`. See `vimium.css`.
- The ranges of a CSS highlight aren't repainted when it is deleted or replaced, only when it is cleared. See
  `matchHighlights` in `mode_find.js`.
- Moving the focus to another frame clears the selection. See `HUD.hideFindMode`.
- Right after the extension is turned on, messages from a page can get no response. See `initializeFrame`.
- After `history.pushState`, `sender.tab.url` can be out of date, so the page sends its URL. There is no
  `webNavigation.onHistoryStateUpdated`, so we use the Navigation API and `tabs.onUpdated`.
- A synthetic click which opens a new tab can be blocked as a popup, so the background page opens those links.
- `storage.sync` is only local.
- `settingsFormatVersion` in `lib/settings.js` is Vimium's version, not ours, so that settings migrations and
  backups from Vimium work.
