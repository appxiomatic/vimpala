// A minimal browser which hosts the extension in WKWebViews, using the same WebKit engine and extension
// implementation as Safari. It exists so that tests don't have to touch the user's own Safari.
import AppKit
import WebKit

final class KeyWindow: NSWindow {
    // WebKit only treats a page as focused if its window is key. Ours never really is.
    override var isKeyWindow: Bool { true }
    override var canBecomeKey: Bool { true }
    // The window is offscreen. Without this, WebKit slows down the timers of the pages in it.
    override var occlusionState: NSWindow.OcclusionState { .visible }
}

@MainActor
final class Tab: NSObject, WKWebExtensionTab, WKNavigationDelegate, WKUIDelegate {
    unowned let browser: Browser
    var webView: WKWebView!
    /// The last URL outside of our test server which this tab tried to visit.
    var externalURL: URL?
    /// The extension's iframes in this page.
    var extensionFrames: [WKFrameInfo] = []
    private var observations: [NSKeyValueObservation] = []

    init(browser: Browser, url: URL?) {
        self.browser = browser
        super.init()
        makeWebView(for: url)
        if let url { webView.load(URLRequest(url: url)) }
    }

    /// Extension pages need a different configuration from web pages, so the web view is replaced
    /// when moving between them.
    func makeWebView(for url: URL?) {
        let isExtensionPage = url.flatMap { browser.controller.extensionContext(for: $0) } != nil
        let configuration = isExtensionPage ? browser.context.webViewConfiguration! : WKWebViewConfiguration()
        configuration.webExtensionController = browser.controller
        webView?.removeFromSuperview()
        webView = WKWebView(frame: browser.window.contentView!.bounds, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isInspectable = true
        observations = [
            webView.observe(\.url) { [weak self] _, _ in MainActor.assumeIsolated { self?.changed(.URL) } },
            webView.observe(\.title) { [weak self] _, _ in MainActor.assumeIsolated { self?.changed(.title) } },
            webView.observe(\.isLoading) { [weak self] _, _ in MainActor.assumeIsolated { self?.changed(.loading) } },
        ]
    }

    private func changed(_ properties: WKWebExtension.TabChangedProperties) {
        browser.controller.didChangeTabProperties(properties, for: self)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if let frame = action.targetFrame, !frame.isMainFrame, action.request.url?.scheme == browser.context.baseURL.scheme {
            extensionFrames.append(frame)
        }
        guard action.targetFrame?.isMainFrame ?? true, let url = action.request.url else { return .allow }
        if ["http", "https"].contains(url.scheme), url.host != "127.0.0.1" {
            externalURL = url
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // The extension should open its own tabs. This would be a popup, which Safari may block.
        browser.popups.append(action.request.url)
        return nil
    }

    func window(for context: WKWebExtensionContext) -> (any WKWebExtensionWindow)? { browser }
    func webView(for context: WKWebExtensionContext) -> WKWebView? { webView }
    func title(for context: WKWebExtensionContext) -> String? { webView.title }
    func url(for context: WKWebExtensionContext) -> URL? { webView.url }
    func isLoadingComplete(for context: WKWebExtensionContext) -> Bool { !webView.isLoading }
    func isSelected(for context: WKWebExtensionContext) -> Bool { browser.active === self }
    func indexInWindow(for context: WKWebExtensionContext) -> Int { browser.tabs.firstIndex { $0 === self } ?? 0 }
    func zoomFactor(for context: WKWebExtensionContext) -> Double { webView.pageZoom }
    func setZoomFactor(_ zoom: Double, for context: WKWebExtensionContext) async throws { webView.pageZoom = zoom }
    func activate(for context: WKWebExtensionContext) async throws { browser.activate(self) }
    func close(for context: WKWebExtensionContext) async throws { browser.close(self) }
    func loadURL(_ url: URL, for context: WKWebExtensionContext) async throws { webView.load(URLRequest(url: url)) }
}

@MainActor
final class Browser: NSObject, WKWebExtensionWindow, WKWebExtensionControllerDelegate {
    let window: NSWindow
    let controller = WKWebExtensionController(configuration: .nonPersistent())
    let context: WKWebExtensionContext
    /// Tests use this rather than the user's clipboard.
    let pasteboard = NSPasteboard.withUniqueName()
    var tabs: [Tab] = []
    var active: Tab!
    var popups: [URL?] = []

    init(extensionDirectory: URL) async throws {
        let webExtension = try await WKWebExtension(resourceBaseURL: extensionDirectory)
        for error in webExtension.errors { print("Manifest: \(error.localizedDescription)") }
        context = WKWebExtensionContext(for: webExtension)
        window = KeyWindow(contentRect: NSRect(x: -5000, y: -5000, width: 900, height: 700),
                           styleMask: [.titled], backing: .buffered, defer: false)
        super.init()
        controller.delegate = self
        for permission in webExtension.requestedPermissions {
            context.setPermissionStatus(.grantedExplicitly, for: permission)
        }
        for pattern in webExtension.allRequestedMatchPatterns {
            context.setPermissionStatus(.grantedExplicitly, for: pattern)
        }
        context.isInspectable = true
        window.orderFrontRegardless()
    }

    /// Returns what's on screen. WKWebView.takeSnapshot differs, in that it paints the page anew.
    func captureWindow() -> NSBitmapImageRep {
        // The SDK no longer declares this function, but its replacement needs the user's permission.
        typealias Capture = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
        let symbol = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage")!
        let includingWindow: UInt32 = 1 << 3
        let ignoringShadow: UInt32 = 1 << 0
        let image = unsafeBitCast(symbol, to: Capture.self)(
            .null, includingWindow, UInt32(window.windowNumber), ignoringShadow)!
        return NSBitmapImageRep(cgImage: image.takeRetainedValue())
    }

    func loadExtension() throws {
        try controller.load(context)
        controller.didOpenWindow(self)
        controller.didFocusWindow(self)
    }

    @discardableResult
    func open(_ url: URL?, at index: Int? = nil, activate shouldActivate: Bool = true) -> Tab {
        let tab = Tab(browser: self, url: url)
        tabs.insert(tab, at: min(index ?? tabs.count, tabs.count))
        if context.isLoaded { controller.didOpenTab(tab) }
        if shouldActivate { activate(tab) }
        return tab
    }

    func activate(_ tab: Tab) {
        let previous = active
        active = tab
        window.contentView!.subviews.forEach { $0.removeFromSuperview() }
        window.contentView!.addSubview(tab.webView)
        window.makeFirstResponder(tab.webView)
        if context.isLoaded { controller.didActivateTab(tab, previousActiveTab: previous) }
    }

    func close(_ tab: Tab) {
        let index = tabs.firstIndex { $0 === tab }!
        tabs.remove(at: index)
        controller.didCloseTab(tab, windowIsClosing: false)
        if tab === active, !tabs.isEmpty { activate(tabs[min(index, tabs.count - 1)]) }
    }

    func tabs(for context: WKWebExtensionContext) -> [any WKWebExtensionTab] { tabs }
    func activeTab(for context: WKWebExtensionContext) -> (any WKWebExtensionTab)? { active }
    func windowType(for context: WKWebExtensionContext) -> WKWebExtension.WindowType { .normal }
    func windowState(for context: WKWebExtensionContext) -> WKWebExtension.WindowState { .normal }
    func isPrivate(for context: WKWebExtensionContext) -> Bool { false }
    func frame(for context: WKWebExtensionContext) -> CGRect { window.frame }
    func focus(for context: WKWebExtensionContext) async throws {}

    func webExtensionController(_ controller: WKWebExtensionController,
                                openWindowsFor context: WKWebExtensionContext) -> [any WKWebExtensionWindow] { [self] }
    func webExtensionController(_ controller: WKWebExtensionController,
                                focusedWindowFor context: WKWebExtensionContext) -> (any WKWebExtensionWindow)? { self }
    func webExtensionController(_ controller: WKWebExtensionController,
                                openNewTabUsing configuration: WKWebExtension.TabConfiguration,
                                for context: WKWebExtensionContext) async throws -> (any WKWebExtensionTab)? {
        open(configuration.url, at: configuration.index, activate: configuration.shouldBeActive)
    }
    func webExtensionController(_ controller: WKWebExtensionController, sendMessage message: Any,
                                toApplicationWithIdentifier identifier: String?,
                                for context: WKWebExtensionContext) async throws -> Any? {
        NativeMessages.respond(to: message, pasteboard: pasteboard)
    }
}
