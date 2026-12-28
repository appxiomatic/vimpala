import AppKit
import SafariServices

/// Answers the messages sent by extension/background_scripts/native.js.
///
/// Never log these messages: they hold the contents of the user's clipboard.
enum NativeMessages {
    static func respond(to message: Any?, pasteboard: NSPasteboard = .general) -> [String: Any] {
        guard let message = message as? [String: Any], let action = message["action"] as? String else {
            return ["ok": false, "error": "Malformed message"]
        }
        switch action {
        case "writeClipboard":
            guard let text = message["text"] as? String else {
                return ["ok": false, "error": "Missing text"]
            }
            pasteboard.clearContents()
            return ["ok": pasteboard.setString(text, forType: .string)]
        case "readClipboard":
            return ["ok": true, "text": pasteboard.string(forType: .string) ?? ""]
        default:
            return ["ok": false, "error": "Unknown action"]
        }
    }
}

class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let response = NSExtensionItem()
        response.userInfo = [
            SFExtensionMessageKey: NativeMessages.respond(to: request?.userInfo?[SFExtensionMessageKey])
        ]
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }
}
