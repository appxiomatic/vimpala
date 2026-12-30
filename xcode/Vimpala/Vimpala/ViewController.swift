//
//  ViewController.swift
//  Vimpala
//
//  Created by Damian on 27/12/2026.
//

import Cocoa
import SafariServices
import WebKit

// Test builds have a different identifier.
let extensionBundleIdentifier = Bundle.main.bundleIdentifier! + ".Extension"

class ViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()

        self.webView.navigationDelegate = self

        self.webView.configuration.userContentController.add(self, name: "controller")

        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)

        // The user can turn the extension on in Safari and then come back.
        NotificationCenter.default.addObserver(self, selector: #selector(updateState), name: NSApplication.didBecomeActiveNotification, object: nil)
    }

    override func viewWillAppear() {
        super.viewWillAppear()

        // The page is the whole window, with the close button on top of it.
        guard let window = view.window else { return }
        window.styleMask.insert(.fullSizeContentView)
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.setContentSize(NSSize(width: 840, height: 610))
        window.center()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        updateState()
    }

    @objc func updateState() {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { (state, error) in
            let isEnabled = error == nil ? state?.isEnabled : nil
            DispatchQueue.main.async {
                self.webView.evaluateJavaScript("show(\(isEnabled.map(String.init) ?? "null"))")
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if (message.body as? String != "open-settings") {
            return
        }

        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { error in
            if let error {
                NSLog("Safari's settings can't be opened: \(error)")
            }
        }
    }

}
