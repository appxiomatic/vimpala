// Called by ViewController.swift. `isEnabled` is null if Safari doesn't know the extension.
function show(isEnabled) {
    document.body.classList.toggle("state-on", isEnabled === true);
    document.body.classList.toggle("state-off", isEnabled === false);
    if (isEnabled === null) {
        document.querySelector("#status .state-unknown").textContent = "Safari hasn’t found it yet";
    }
}

document.querySelector("#open-settings").addEventListener("click", () => {
    webkit.messageHandlers.controller.postMessage("open-settings");
});
