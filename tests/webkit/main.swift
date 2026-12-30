// Integration tests: real key presses, sent to real pages, with the extension running in WebKit.
// Usage: npm run test:webkit
import AppKit
import WebKit

struct Failure: Error, CustomStringConvertible { let description: String }

let baseURL = URL(string: CommandLine.arguments[2])!
let filter = CommandLine.arguments.dropFirst(3).first

@MainActor
struct Harness {
    let browser: Browser

    func page(_ name: String) -> URL { baseURL.appending(path: name) }

    @discardableResult
    func js(_ script: String, in tab: Tab? = nil) async throws -> Any? {
        try await (tab ?? browser.active).webView.evaluateJavaScript(script)
    }

    func waitUntil(_ what: String, timeout: Double = 5, _ condition: () async throws -> Bool) async throws {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if (try? await condition()) == true { return }
            try await Task.sleep(for: .milliseconds(30))
        }
        throw Failure(description: "Timed out waiting until \(what)")
    }

    func expect(_ condition: Bool, _ message: String) throws {
        if !condition { throw Failure(description: message) }
    }

    /// Sends key presses. "\u{1b}" is Escape, and "\r" is Enter.
    func press(_ keys: String) async throws {
        let codes: [Character: UInt16] = [
            "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13,
            "e": 14, "r": 15, "y": 16, "t": 17, "o": 31, "u": 32, "i": 34, "p": 35, "l": 37, "j": 38, "k": 40,
            "n": 45, "m": 46, "0": 29, "/": 44, "?": 44, " ": 49, "\t": 48, "\r": 36, "\u{1b}": 53,
        ]
        for key in keys {
            let lower = Character(key.lowercased())
            let isShifted = key.isUppercase || key == "?"
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                let event = NSEvent.keyEvent(
                    with: type, location: .zero, modifierFlags: isShifted ? .shift : [],
                    timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: browser.window.windowNumber,
                    context: nil, characters: String(key), charactersIgnoringModifiers: String(key),
                    isARepeat: false, keyCode: codes[lower]!)!
                browser.window.sendEvent(event)
            }
            try await Task.sleep(for: .milliseconds(40))
        }
    }

    /// Closes every tab but one, and opens a page in it with the extension ready.
    func reset(to name: String = "index.html") async throws {
        let old = browser.tabs
        browser.open(page(name))
        old.forEach(browser.close)
        browser.popups = []
        try await waitUntilReady()
    }

    func waitUntilReady() async throws {
        let tab = browser.active!
        try await waitUntil("the page has loaded") { !tab.webView.isLoading && tab.webView.url != nil }
        // The content script handles keys once the background page has told it that it's enabled.
        try await Task.sleep(for: .milliseconds(400))
    }

    static let visibleFrame = """
        (name) => [...document.documentElement.children].map((e) => e.shadowRoot?.querySelector("iframe"))
          .some((f) => f?.classList.contains(name) && f.classList.contains("vimium-ui-component-visible"))
        """
    func isShowing(_ frame: String) async throws -> Bool {
        try await js("(\(Self.visibleFrame))('\(frame)')") as? Bool ?? false
    }

    /// The hint markers' text, in the order of the elements on the page.
    func hints() async throws -> [String] {
        try await js("""
            [...document.querySelectorAll(".vimiumHintMarker, .vimium-hint-marker")]
              .concat([...document.documentElement.children].flatMap((e) =>
                [...(e.shadowRoot?.querySelectorAll(".vimiumHintMarker") ?? [])]))
              .map((e) => [e.getBoundingClientRect().top, e.textContent.trim().toLowerCase()])
              .sort((a, b) => a[0] - b[0]).map((e) => e[1])
            """) as? [String] ?? []
    }

    func activateHint(_ command: String, index: Int) async throws {
        try await press(command)
        try await waitUntil("link hints are shown") { try await hints().count >= 3 }
        try await press(hints()[index])
    }
}

@MainActor
func allTests() -> [(String, (Harness) async throws -> Void)] {[
    ("scrolls with j, k, G and gg", { h in
        try await h.press("j")
        try await h.waitUntil("the page scrolls down") { (try await h.js("scrollY") as? Double ?? 0) > 0 }
        try await h.press("G")
        try await h.waitUntil("the page is at its end") { 
            try await h.js("Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight") as? Bool == true
        }
        try await h.press("gg")
        try await h.waitUntil("the page is at its top") { try await h.js("scrollY") as? Double == 0 }
        try h.expect((try await h.js("keys.length") as? Int) == 0, "The page saw keys which were commands")
    }),
    ("follows a link with f", { h in
        try await h.activateHint("f", index: 0)
        try await h.waitUntil("page 2 is open") { h.browser.active.webView.url?.lastPathComponent == "page2.html" }
        try h.expect(h.browser.tabs.count == 1, "Expected one tab")
    }),
    ("opens a link in one background tab with F", { h in
        try await h.activateHint("F", index: 0)
        try await h.waitUntil("a tab opens") { h.browser.tabs.count == 2 }
        try await Task.sleep(for: .milliseconds(300))
        try h.expect(h.browser.tabs.count == 2 && h.browser.popups.isEmpty, "The link opened more than once")
        try h.expect(h.browser.active === h.browser.tabs[0], "The new tab should be in the background")
        try h.expect(h.browser.active.webView.url?.lastPathComponent == "index.html", "The current tab navigated")
        try h.expect((try await h.js("clicks.join()") as? String) == "plain", "The page should see the click")
    }),
    ("opens target=_blank links without a popup", { h in
        try await h.activateHint("f", index: 1)
        try await h.waitUntil("a tab opens") { h.browser.tabs.count == 2 }
        try h.expect(h.browser.popups.isEmpty, "The link opened as a popup")
        try h.expect(h.browser.active === h.browser.tabs[1], "The new tab should be active")
    }),
    ("lets the user type in inputs, and leaves with Escape", { h in
        try await h.js("document.querySelector('#input').focus()")
        try await h.press("jfx")
        try await h.waitUntil("the input has every key") {
            try await h.js("document.querySelector('#input').value") as? String == "jfx"
        }
        try await h.press("\u{1b}")
        try await h.waitUntil("the input loses focus") { try await h.js("document.activeElement.tagName") as? String == "BODY" }
    }),
    ("passes keys to the page in insert mode", { h in
        try await h.press("i")
        try await h.waitUntil("the HUD is shown") { try await h.isShowing("vimium-hud-frame") }
        try await h.press("j")
        try await h.waitUntil("the page sees j") { try await h.js("keys.join()") as? String == "j" }
        try h.expect((try await h.js("scrollY") as? Double) == 0, "j should not scroll")
    }),
    ("finds text with /", { h in
        try await h.press("/")
        try await h.waitUntil("the HUD is shown") { try await h.isShowing("vimium-hud-frame") }
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("brown")
        try await h.press("\r")
        // The match is already selected while typing, so also wait until Enter has moved the focus back to the page.
        try await h.waitUntil("the find bar loses the focus") {
            try await h.js("document.activeElement === document.body") as? Bool == true
        }
        try await h.waitUntil("the caret is at the match") {
            try await h.js("getSelection().anchorNode?.data.slice(getSelection().anchorOffset).startsWith('brown')") as? Bool == true
        }
        try h.expect((try await h.js("CSS.highlights.size") as? Int ?? 0) > 0, "The match should be highlighted")
        try await h.press("j")
        try await h.waitUntil("commands work again") { (try await h.js("scrollY") as? Double ?? 0) > 0 }
    }),
    ("removes highlights which no longer match", { h in
        func count(_ isColor: (NSColor) -> Bool) async throws -> Int {
            // Wait for WebKit to paint.
            try await Task.sleep(for: .milliseconds(400))
            let bitmap = await h.browser.captureWindow()
            var result = 0
            for y in stride(from: 0, to: bitmap.pixelsHigh / 2, by: 2) {
                for x in stride(from: 0, to: bitmap.pixelsWide, by: 2)
                where isColor(bitmap.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!) { result += 1 }
            }
            return result
        }
        let isYellow = { (c: NSColor) in c.redComponent > 0.9 && c.greenComponent > 0.9 && c.blueComponent < 0.4 }
        let isOrange = { (c: NSColor) in
            c.redComponent > 0.9 && c.greenComponent > 0.4 && c.greenComponent < 0.75 && c.blueComponent < 0.4
        }
        try await h.press("/")
        try await h.waitUntil("the HUD is shown") { try await h.isShowing("vimium-hud-frame") }
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("o")
        try h.expect(try await count(isYellow) > 0, "The other matches should be yellow")
        try await h.press("v")
        // Slivers can remain, because WebKit paints highlights slightly larger than it clears them.
        try h.expect(try await count(isYellow) < 20, "Highlights of the shorter query remain")
        try h.expect(try await count(isOrange) > 0, "The match should be orange")
        try await h.press("\u{1b}")
        try h.expect(try await count(isOrange) < 20, "Highlights remain after Escape")
    }),
    ("searches from the Vomnibar", { h in
        try await h.press("o")
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
        try await Task.sleep(for: .milliseconds(200))
        try await h.press("quick fox")
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("\r")
        let tab = h.browser.active!
        try await h.waitUntil("a search starts") { tab.externalURL != nil }
        try h.expect(tab.externalURL!.absoluteString == "https://www.google.com/search?q=quick%20fox", "Got \(tab.externalURL!)")
    }),
    ("closes the Vomnibar with Escape as the first key", { h in
        try await h.press("o")
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
        try await Task.sleep(for: .milliseconds(200))
        try await h.press("\u{1b}")
        try await h.waitUntil("the Vomnibar is hidden") { !(try await h.isShowing("vomnibar-frame")) }
        try await h.press("j")
        try await h.waitUntil("commands work again") { (try await h.js("scrollY") as? Double ?? 0) > 0 }
    }),
    ("keeps everything typed right after opening the Vomnibar", { h in
        try await h.press("oquick fox")
        try await Task.sleep(for: .milliseconds(500))
        try await h.press("\r")
        let tab = h.browser.active!
        try await h.waitUntil("a search starts") { tab.externalURL != nil }
        try h.expect(tab.externalURL!.absoluteString == "https://www.google.com/search?q=quick%20fox", "Got \(tab.externalURL!)")
    }),
    ("suggests the other tabs before the user types", { h in
        h.browser.open(h.page("page2.html"), activate: false)
        try await h.waitUntil("page 2 loads") { h.browser.tabs[1].webView.title == "Page 2" }
        try await h.press("o")
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
        try await Task.sleep(for: .milliseconds(400))
        try await h.press("\t\r")
        try await h.waitUntil("page 2 is active") { h.browser.active === h.browser.tabs[1] }
    }),
    ("teaches the keys, which work in the tutorial too", { h in
        h.browser.open(h.browser.context.baseURL.appending(path: "pages/how_to_use.html"))
        try await h.waitUntilReady()
        try await h.press("jkdulh")
        try await h.waitUntil("two steps are done") {
            try await h.js("document.querySelector('#count').textContent") as? String == "2 of 7"
        }
        try await h.press("G")
        try await h.waitUntil("the page has scrolled to the end") {
            try await h.js("scrollY > 1000 && scrollY + innerHeight > document.body.scrollHeight - 5") as? Bool == true
        }
        try await h.press("gg")
        try await h.waitUntil("the page has scrolled to the start") { try await h.js("scrollY") as? Double == 0 }
        try await h.js("document.querySelector('[data-step=link]').scrollIntoView({ block: 'center' })")
        try await h.press("f")
        try await h.waitUntil("the links have hints") {
            (try await h.js("document.querySelectorAll('.vimiumHintMarker').length") as? Int ?? 0) >= 3
        }
        let hint = try await h.js("document.querySelector('.vimiumHintMarker').textContent") as! String
        try await h.press(hint.lowercased())
        try await h.waitUntil("the step about links is done") {
            try await h.js("document.querySelector('[data-step=link]').classList.contains('done')") as? Bool == true
        }
    }),
    ("remembers pages if that's turned on, and clears them", { h in
        let page = h.browser.active!
        let options = h.browser.open(h.browser.context.baseURL.appending(path: "pages/options.html"))
        try await h.waitUntilReady()
        try await h.js("window.confirm = () => true; document.querySelector('[name=rememberHistory]').click()", in: options)
        try await h.waitUntil("the setting is saved") {
            try await h.js("Settings.get('rememberHistory')", in: options) as? Bool == true
        }
        page.webView.load(URLRequest(url: h.page("page2.html")))
        try await h.waitUntil("the page is counted") {
            try await h.js("window.dispatchEvent(new Event('focus'))", in: options)
            return try await h.js("document.querySelector('#page-history-count').textContent", in: options) as? String == "1 page"
        }
        try await h.js("document.querySelector('#clear-page-history').click()", in: options)
        try await h.waitUntil("the list is empty") {
            try await h.js("document.querySelector('#page-history-count').textContent", in: options) as? String == "None yet"
        }
        try await h.js("document.querySelector('[name=rememberHistory]').click()", in: options)
        try await h.waitUntil("the setting is off again") {
            try await h.js("Settings.get('rememberHistory')", in: options) as? Bool == false
        }
    }),
    ("switches to a tab from the Vomnibar", { h in
        h.browser.open(h.page("page2.html"), activate: false)
        try await h.waitUntil("page 2 loads") { h.browser.tabs[1].webView.title == "Page 2" }
        try await h.press("T")
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
        try await Task.sleep(for: .milliseconds(200))
        try await h.press("page")
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("\r")
        try await h.waitUntil("page 2 is active") { h.browser.active === h.browser.tabs[1] }
    }),
    ("copies the URL with yy, and opens it with P", { h in
        try await h.press("yy")
        try await h.waitUntil("the URL is copied") {
            h.browser.pasteboard.string(forType: .string) == h.page("index.html").absoluteString
        }
        h.browser.pasteboard.clearContents()
        h.browser.pasteboard.setString(h.page("page3.html").absoluteString, forType: .string)
        try await h.press("P")
        try await h.waitUntil("page 3 opens") { h.browser.active.webView.url?.lastPathComponent == "page3.html" }
    }),
    ("closes a tab with x and restores it with X", { h in
        h.browser.open(h.page("page2.html"))
        try await h.waitUntilReady()
        try await h.press("x")
        try await h.waitUntil("the tab closes") { h.browser.tabs.count == 1 }
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("X")
        try await h.waitUntil("the tab is back") { h.browser.active.webView.url?.lastPathComponent == "page2.html" }
        try h.expect(h.browser.tabs.count == 2, "Expected two tabs")
    }),
    ("switches tabs with J and K", { h in
        h.browser.open(h.page("page2.html"))
        try await h.waitUntilReady()
        try await h.press("J")
        try await h.waitUntil("the first tab is active") { h.browser.active === h.browser.tabs[0] }
        try await h.press("K")
        try await h.waitUntil("the second tab is active") { h.browser.active === h.browser.tabs[1] }
    }),
    ("zooms with zi and z0", { h in
        try await h.press("zi")
        try await h.waitUntil("the page is zoomed in") { h.browser.active.webView.pageZoom == 1.15 }
        try await h.press("z0")
        try await h.waitUntil("the zoom is reset") { h.browser.active.webView.pageZoom == 1 }
    }),
    ("shows the help dialog with ?", { h in
        try await h.press("?")
        try await h.waitUntil("the help dialog is shown") { try await h.isShowing("vimium-help-dialog-frame") }
    }),
    ("opens the commands and the settings from the help dialog", { h in
        let page = h.browser.active!
        for (selector, file) in [("#all-commands", "command_listing.html"), ("#options-page", "options.html")] {
            try await h.press("?")
            try await h.waitUntil("the help dialog is shown") { try await h.isShowing("vimium-help-dialog-frame") }
            try await h.waitUntil("\(file) is open") {
                for frame in page.extensionFrames where h.browser.active === page {
                    _ = try? await page.webView.evaluateJavaScript(
                        "document.querySelector('#dialog \(selector)')?.click()", in: frame, contentWorld: .page)
                }
                return h.browser.active.webView.url?.lastPathComponent == file
            }
            h.browser.close(h.browser.active)
            h.browser.activate(page)
            try await h.press("\u{1b}")
            try await h.waitUntil("the help dialog is hidden") { !(try await h.isShowing("vimium-help-dialog-frame")) }
        }
    }),
    ("scrolls the help dialog with j", { h in
        try await h.press("?")
        try await h.waitUntil("the help dialog is shown") { try await h.isShowing("vimium-help-dialog-frame") }
        try await Task.sleep(for: .milliseconds(400))
        let before = h.browser.captureWindow().representation(using: .png, properties: [:])
        for _ in 0..<4 { try await h.press("j") }
        try await h.waitUntil("the commands have scrolled") {
            h.browser.captureWindow().representation(using: .png, properties: [:]) != before
        }
        try await h.press("\u{1b}")
        try await h.waitUntil("the help dialog is hidden") { !(try await h.isShowing("vimium-help-dialog-frame")) }
    }),
    ("covers the whole window with the help dialog when the page is zoomed", { h in
        // The help dialog dims the page. Check that by looking at the bottom right corner.
        func cornerBrightness() async throws -> CGFloat {
            let image = try await h.browser.active.webView.takeSnapshot(configuration: nil)
            let bitmap = NSBitmapImageRep(data: image.tiffRepresentation!)!
            return bitmap.colorAt(x: bitmap.pixelsWide - 40, y: bitmap.pixelsHigh - 40)!
                .usingColorSpace(.deviceRGB)!.brightnessComponent
        }
        h.browser.active.webView.pageZoom = 0.75
        try await Task.sleep(for: .milliseconds(200))
        try h.expect(try await cornerBrightness() > 0.9, "The page should be white at first")
        try await h.press("?")
        try await h.waitUntil("the corner is dimmed") { try await cornerBrightness() < 0.7 }
    }),
    ("opens the new tab page with t, showing the Vomnibar", { h in
        try await h.press("t")
        try await h.waitUntil("the new tab page opens") { h.browser.active.webView.url?.lastPathComponent == "new_tab.html" }
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
    }),
    ("applies a new theme to pages which are already open", { h in
        let page = h.browser.active!
        try await h.press("o")
        try await h.waitUntil("the Vomnibar is shown") { try await h.isShowing("vomnibar-frame") }
        try await Task.sleep(for: .milliseconds(200))
        try await h.press("\u{1b}")
        try await h.waitUntil("the Vomnibar is hidden") { !(try await h.isShowing("vomnibar-frame")) }

        let options = h.browser.open(h.browser.context.baseURL.appending(path: "pages/options.html"))
        try await h.waitUntilReady()
        for name in ["sakura", "default"] {
            let color = name == "sakura" ? "rgb(61, 17, 40)" : "rgb(255, 215, 94)"
            h.browser.activate(options)
            try await h.js("""
                document.querySelector("[name=appearance][value=dark]").click();
                document.querySelector("[name=theme][value=\(name)]").click();
                """, in: options)
            try await h.waitUntil("\(name) is saved") {
                try await h.js("Settings.get('theme')", in: options) as? String == name
            }
            h.browser.activate(page)
            try await Task.sleep(for: .milliseconds(300))
            try await h.press("f")
            try await h.waitUntil("the hints are in the colors of \(name)") {
                try await h.js("getComputedStyle(document.querySelector('.vimiumHintMarker span')).color") as? String == color
            }
            try await h.press("\u{1b}")
        }

        _ = try await options.webView.callAsyncJavaScript(
            "await Settings.set('userDefinedLinkHintCss', 'div > .vimiumHintMarker { background: rgb(1, 2, 3); }');",
            contentWorld: .page)
        try await Task.sleep(for: .milliseconds(300))
        try await h.press("f")
        try await h.waitUntil("the hints are in the user's own color") {
            try await h.js("getComputedStyle(document.querySelector('.vimiumHintMarker')).backgroundColor") as? String == "rgb(1, 2, 3)"
        }
        try await h.press("\u{1b}")
        _ = try await options.webView.callAsyncJavaScript(
            "await Settings.set('userDefinedLinkHintCss', '');", contentWorld: .page)
        h.browser.activate(options)
        try await h.js("document.querySelector('[name=appearance][value=auto]').click()", in: options)
        try await h.waitUntil("the appearance is reset") {
            try await h.js("Settings.get('appearance')", in: options) as? String == "auto"
        }
    }),
    ("obeys exclusion rules, also after history.pushState", { h in
        let options = h.browser.open(h.browser.context.baseURL.appending(path: "pages/options.html"))
        try await h.waitUntilReady()
        try await h.waitUntil("the options are shown") {
            try await h.js("document.querySelector('[name=searchUrl]').value", in: options) as? String == "https://www.google.com/search?q="
        }
        _ = try await options.webView.callAsyncJavaScript(
            "await Settings.set('exclusionRules', [{ pattern: '*/excluded*', passKeys: '' }]);", contentWorld: .page)
        h.browser.close(options)
        try await h.js("history.pushState({}, '', '/excluded')")
        try await Task.sleep(for: .milliseconds(500))
        try await h.press("j")
        try await h.waitUntil("the excluded page sees j") { try await h.js("keys.join()") as? String == "j" }
        try await h.js("history.pushState({}, '', '/index.html')")
        try await Task.sleep(for: .milliseconds(500))
        try await h.press("j")
        try h.expect((try await h.js("keys.join()") as? String) == "j", "Keys should be commands again")
    }),
]}

@MainActor
func runTests() async -> Int32 {
    do {
        let browser = try await Browser(extensionDirectory: URL(filePath: CommandLine.arguments[1], directoryHint: .isDirectory))
        let harness = Harness(browser: browser)
        var failures = 0
        func run(_ name: String, _ body: () async throws -> Void) async {
            if let filter, !name.contains(filter) { return }
            do {
                try await body()
                print("ok    \(name)")
            } catch {
                failures += 1
                print("FAIL  \(name)\n      \(error)")
            }
        }

        // The first test covers a page which was already open when the extension is turned on.
        browser.open(harness.page("index.html"))
        try await harness.waitUntil("the page loads") { browser.active.webView.title == "Index" }
        let first = browser.active!
        try browser.loadExtension()
        await run("shows how to use it after the first start") {
            try await harness.waitUntil("the tutorial opens") {
                browser.active.webView.url?.lastPathComponent == "how_to_use.html"
            }
        }
        try await Task.sleep(for: .seconds(1))
        browser.tabs.filter { $0 !== first }.forEach(browser.close)
        browser.activate(first)
        try await Task.sleep(for: .milliseconds(200))
        await run("works in tabs which were already open") {
            try await harness.press("j")
            try await harness.waitUntil("the page scrolls") { (try await harness.js("scrollY") as? Double ?? 0) > 0 }
        }
        for (name, body) in allTests() {
            await run(name) {
                try await harness.reset()
                try await body(harness)
            }
        }
        let errors = browser.context.errors
        if !errors.isEmpty { print("\nErrors reported by the extension:") }
        for error in errors { print("  \(error.localizedDescription)") }
        print(failures == 0 ? "\nPass" : "\n\(failures) failed")
        return failures == 0 ? 0 : 1
    } catch {
        print("Could not run the tests: \(error)")
        return 1
    }
}

setvbuf(stdout, nil, _IONBF, 0)
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
Task { @MainActor in exit(await runTests()) }
app.run()
