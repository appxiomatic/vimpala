// Records the videos of the website. It presses real keys in the real extension, in the browser which the WebKit tests
// use, and draws a window around the page and the keys on top. See record.sh.
import AppKit
import WebKit

let arguments = CommandLine.arguments // extension, output, light or dark, port, ffmpeg, pages
let isDark = arguments[3] == "dark"
let size = NSSize(width: 960, height: 600), barHeight = 40.0, scale = 2.0, framesPerSecond = 30.0

func color(_ light: Int, _ dark: Int, _ alpha: Double = 1) -> NSColor {
    let hex = isDark ? dark : light
    return NSColor(srgbRed: Double(hex >> 16) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255, alpha: alpha)
}

@MainActor
final class Recorder {
    let browser: Browser
    private var encoder: Process!, pipe: Pipe!, start = 0.0, frames = 0, captures = 0
    private var timer: Timer!
    private var keys: [String] = [], keysUntil = 0.0, lastKey = 0.0
    private let context = CGContext(
        data: nil, width: Int(size.width * scale), height: Int(size.height * scale), bitsPerComponent: 8,
        bytesPerRow: Int(size.width * scale) * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    private var now: Double { ProcessInfo.processInfo.systemUptime }

    init(_ browser: Browser) { self.browser = browser }

    func begin(_ name: String) throws {
        pipe = Pipe()
        encoder = Process()
        encoder.executableURL = URL(filePath: arguments[5])
        encoder.arguments = ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "\(context.width)x\(context.height)",
            "-r", "\(framesPerSecond)", "-i", "-", "-c:v", "libx264rgb", "-qp", "0", "-preset", "ultrafast", "\(arguments[2])/\(name)-\(arguments[3]).mkv"]
        encoder.standardInput = pipe
        try encoder.run()
        (start, frames, captures) = (now, 0, 0)
        timer = Timer(timeInterval: 1 / framesPerSecond, repeats: true) { [unowned self] _ in MainActor.assumeIsolated { capture() } }
        RunLoop.main.add(timer, forMode: .common)
    }

    func end() throws {
        timer.invalidate()
        try pipe.fileHandleForWriting.close()
        encoder.waitUntilExit()
        print("\(arguments[3]): \(frames) frames, \(captures) captured")
        keys = []
    }

    private func capture() {
        let due = Int((now - start) * framesPerSecond) + 1 - frames
        guard due > 0 else { return }
        draw()
        let data = Data(bytes: context.data!, count: context.bytesPerRow * context.height)
        for _ in 0..<due { pipe.fileHandleForWriting.write(data) }
        frames += due
        captures += 1
    }

    private func text(_ string: String, _ font: NSFont, _ color: NSColor) -> NSAttributedString {
        NSAttributedString(string: string, attributes: [.font: font, .foregroundColor: color])
    }

    private func draw() {
        context.saveGState()
        context.scaleBy(x: scale, y: scale)
        NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
        color(0xfffaf1, 0x1b1729).setFill()
        NSRect(origin: .zero, size: size).fill()
        let page = NSRect(x: 0, y: 0, width: size.width, height: size.height - barHeight)
        let image = browser.captureWindow().cgImage!
        let height = Int(page.height * Double(image.width) / page.width)
        context.draw(image.cropping(to: CGRect(x: 0, y: image.height - height, width: image.width, height: height))!, in: page)
        drawBar()
        drawKeys()
        context.restoreGState()
    }

    private func drawBar() {
        let bar = NSRect(x: 0, y: size.height - barHeight, width: size.width, height: barHeight)
        color(0xf4e6cf, 0x2a2440).setFill()
        bar.fill()
        for (i, hex) in [0xff5f57, 0xfebc2e, 0x28c840].enumerated() {
            color(hex, hex).setFill()
            NSBezierPath(ovalIn: NSRect(x: 16 + Double(i) * 20, y: bar.midY - 6, width: 12, height: 12)).fill()
        }
        let left = 92.0, width = (size.width - left - 14) / Double(browser.tabs.count)
        for (i, tab) in browser.tabs.enumerated() {
            let rect = NSRect(x: left + Double(i) * width, y: bar.minY + 6, width: width - 6, height: barHeight - 12)
            let isActive = tab === browser.active
            if isActive {
                color(0xfffaf1, 0x453c62).setFill()
                NSBezierPath(roundedRect: rect, xRadius: 14, yRadius: 14).fill()
            }
            let title = text(tab.webView.title ?? "", .systemFont(ofSize: 12, weight: isActive ? .semibold : .regular),
                             color(0x35241a, 0xf5eadc, isActive ? 1 : 0.6))
            let w = min(title.size().width, rect.width - 24)
            title.draw(with: NSRect(x: rect.midX - w / 2, y: rect.midY - 4, width: w + 1, height: 16), options: [.truncatesLastVisibleLine])
        }
    }

    private func drawKeys() {
        guard !keys.isEmpty else { return }
        let fade = min(1, max(0, (keysUntil - now) / 0.2))
        guard fade > 0 else { keys = []; return }
        let labels = keys.map { text($0, .monospacedSystemFont(ofSize: 22, weight: .semibold), color(0x35241a, 0xf5eadc)) }
        let widths = labels.map { max(42, $0.size().width + 24) }
        var x = (size.width - widths.reduce(0, +) - Double(keys.count - 1) * 6) / 2
        context.setAlpha(fade)
        for (i, label) in labels.enumerated() {
            // The last key is down for a moment.
            let y = 24 - (i == labels.count - 1 && now - lastKey < 0.12 ? 4.0 : 0)
            let key = NSRect(x: x, y: y, width: widths[i], height: 44)
            context.saveGState()
            context.setShadow(offset: CGSize(width: 0, height: -10), blur: 36, color: NSColor.black.withAlphaComponent(0.4).cgColor)
            color(0xc9a27a, 0x0d0a17).setFill()
            NSBezierPath(roundedRect: NSRect(x: x, y: 20, width: widths[i], height: 44), xRadius: 12, yRadius: 12).fill()
            context.restoreGState()
            color(0xffffff, 0x4a4168).setFill()
            NSBezierPath(roundedRect: key, xRadius: 12, yRadius: 12).fill()
            let s = label.size()
            label.draw(at: NSPoint(x: key.midX - s.width / 2, y: key.midY - s.height / 2))
            x += widths[i] + 6
        }
    }

    func wait(_ seconds: Double) async throws { try await Task.sleep(for: .seconds(seconds)) }

    private static let codes: [Character: UInt16] = [
        "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13, "e": 14, "r": 15,
        "y": 16, "t": 17, "o": 31, "u": 32, "i": 34, "p": 35, "l": 37, "j": 38, "k": 40, "/": 44, "n": 45, "m": 46, "\r": 36, "\t": 48, "\u{1b}": 53,
    ]

    /// Presses the keys, and shows them. Keys pressed with `joined` are shown next to the previous ones.
    func press(_ characters: String, every interval: Double = 0.14, joined: Bool = false, shown: Double = 0.8) async throws {
        if !joined { keys = [] }
        for character in characters {
            let name = ["\r": "return", "\t": "tab", "\u{1b}": "esc"][character] ?? String(character)
            keys.append(name)
            lastKey = now
            keysUntil = now + shown
            let c = String(character), lower = Character(c.lowercased())
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                browser.window.sendEvent(NSEvent.keyEvent(
                    with: type, location: .zero, modifierFlags: character.isUppercase ? .shift : [], timestamp: now,
                    windowNumber: browser.window.windowNumber, context: nil, characters: c, charactersIgnoringModifiers: c,
                    isARepeat: false, keyCode: Self.codes[lower]!)!)
            }
            try await wait(interval)
        }
    }
}

@MainActor
func record() async throws {
    let browser = try await Browser(extensionDirectory: URL(filePath: arguments[1], directoryHint: .isDirectory))
    browser.window.appearance = NSAppearance(named: isDark ? .darkAqua : .aqua)
    browser.window.setContentSize(NSSize(width: size.width, height: size.height - barHeight))
    let r = Recorder(browser), base = URL(string: "http://127.0.0.1:\(arguments[4])/")!
    let page = browser.open(base.appending(path: "index.html"))
    try await r.wait(0.5)
    try browser.loadExtension()
    try await r.wait(1.5)
    // The tour opens after the first start.
    browser.tabs.filter { $0 !== page }.forEach(browser.close)
    // These have better addresses than our server's.
    let pages = URL(filePath: arguments[6]), css = try String(contentsOf: pages.appending(path: "style.css"), encoding: .utf8)
    for (address, html) in [
        ("https://birds.example/oxpeckers", "<title>Birds of the Okavango</title>"),
        ("https://savanna.example/packing", try String(contentsOf: pages.appending(path: "journal.html"), encoding: .utf8)
            .replacingOccurrences(of: "<link rel=\"stylesheet\" href=\"style.css\">", with: "<style>\(css)</style>")),
    ] {
        let tab = browser.open(nil)
        tab.webView.navigationDelegate = nil
        tab.webView.loadSimulatedRequest(URLRequest(url: URL(string: address)!), responseHTML: html)
        try await r.wait(0.5)
    }
    browser.activate(page)
    try await r.wait(0.5)

    try r.begin("scroll")
    try await r.wait(0.6)
    try await r.press("jjjj", every: 0.28)
    try await r.wait(0.4)
    try await r.press("d"); try await r.wait(0.75)
    try await r.press("u"); try await r.wait(0.75)
    try await r.press("G"); try await r.wait(1.1)
    try await r.press("gg"); try await r.wait(1.3)
    try r.end()

    try r.begin("links")
    try await r.wait(0.7)
    try await r.press("f", shown: 1.2)
    try await r.wait(1.3)
    let hint = try await page.webView.evaluateJavaScript("""
        (() => { const link = document.querySelector("#leopard").getBoundingClientRect();
          const distance = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.left - link.left, r.top - link.top); };
          return [...document.querySelectorAll(".vimiumHintMarker")].sort((a, b) => distance(a) - distance(b))[0].textContent; })()
        """) as! String
    try await r.press(hint.lowercased(), every: 0.3)
    try await r.wait(1.9)
    try await r.press("H"); try await r.wait(1.3)
    try r.end()

    try r.begin("vomnibar")
    try await r.wait(0.7)
    try await r.press("o"); try await r.wait(1.3)
    try await r.press("jour", every: 0.2); try await r.wait(0.8)
    try await r.press("\t"); try await r.wait(0.5)
    try await r.press("\r"); try await r.wait(2)
    try r.end()
    browser.activate(page)
    try await r.wait(0.4)

    try r.begin("find")
    try await r.wait(0.7)
    try await r.press("/"); try await r.wait(0.6)
    try await r.press("impala", every: 0.15); try await r.wait(0.6)
    try await r.press("\r"); try await r.wait(0.6)
    try await r.press("n"); try await r.wait(0.8)
    try await r.press("n"); try await r.wait(0.8)
    try await r.press("N"); try await r.wait(1.2)
    try r.end()
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
Task { @MainActor in
    do { try await record() } catch { print("Failed: \(error)"); exit(1) }
    exit(0)
}
app.run()
