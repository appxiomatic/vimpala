// Bridges to the native app extension (SafariWebExtensionHandler.swift).
//
// Safari only allows navigator.clipboard during a user gesture, and by the time one of our commands
// reaches an extension page the gesture is gone. The native side has no such limit, and it also
// works on plain HTTP pages, where navigator.clipboard does not exist.

// Safari ignores the application ID and always routes to the containing app's extension.
const applicationId = "application.id";

async function send(message) {
  const response = await chrome.runtime.sendNativeMessage(applicationId, message);
  if (!response?.ok) {
    throw new Error(`Native message "${message.action}" failed: ${response?.error}`);
  }
  return response;
}

export async function writeClipboard(text) {
  await send({ action: "writeClipboard", text });
}

export async function readClipboard() {
  return (await send({ action: "readClipboard" })).text ?? "";
}
