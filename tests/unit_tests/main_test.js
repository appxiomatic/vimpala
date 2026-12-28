import "./test_helper.js";
import * as testHelper from "./test_helper.js";
import "../../extension/lib/settings.js";
import "../../extension/background_scripts/main.js";
import * as commands from "../../extension/background_scripts/commands.js";

context("HintCoordinator", () => {
  should("prepareToActivateLinkHintsMode", async () => {
    let receivedMessages = [];
    const frameIdToHintDescriptors = {
      "0": { frameId: 0, localIndex: 123, linkText: null },
      "1": { frameId: 1, localIndex: 456, linkText: null },
    };

    stub(chrome.webNavigation, "getAllFrames", () => [{ frameId: 0 }, { frameId: 1 }]);

    stub(
      chrome.tabs,
      "sendMessage",
      testHelper.withPromise((_tabId, message, options) => {
        if (message.messageType == "getHintDescriptors") {
          return frameIdToHintDescriptors[options.frameId];
        } else if (message.messageType == "activateMode") {
          receivedMessages.push(message);
        }
      }),
    );

    await HintCoordinator.prepareToActivateLinkHintsMode(0, 0, {
      modeIndex: 0,
      requestedByHelpDialog: false,
    });

    receivedMessages = receivedMessages.map(
      (m) => Utils.pick(m, ["frameId", "frameIdToHintDescriptors"]),
    );

    // Each frame should receive only the hint descriptors from the other frames.
    assert.equal([
      { frameId: 0, frameIdToHintDescriptors: { "1": frameIdToHintDescriptors[1] } },
      { frameId: 1, frameIdToHintDescriptors: { "0": frameIdToHintDescriptors[0] } },
    ], receivedMessages);
  });
});

context("createTab command", () => {
  let tabCreated;
  let requestStub;

  setup(async () => {
    stub(chrome.tabs, "create", (args) => {
      tabCreated = args;
    });
    requestStub = {
      registryEntry: new commands.RegistryEntry({ options: {} }),
      tab: {},
      count: 1,
    };
    await Settings.load();
  });

  should("open the provided URL", async () => {
    requestStub.url = "https://example.com";
    await BackgroundCommands.createTab(requestStub);
    assert.equal("https://example.com", tabCreated.url);
  });

  should("open the vimium new tab page", async () => {
    await Settings.set("newTabDestination", Settings.newTabDestinations.vimiumNewTabPage);
    await BackgroundCommands.createTab(requestStub);
    assert.equal(Settings.vimiumNewTabPageUrl, tabCreated.url);
  });

  should("open the browser's new tab page", async () => {
    await Settings.set("newTabDestination", Settings.newTabDestinations.browserNewTabPage);
    await BackgroundCommands.createTab(requestStub);
    // The URL argument to chrome.tabs.create is omitted when we want to use the browser's NTP.
    assert.isTrue(tabCreated != null);
    assert.equal(undefined, tabCreated.url);
  });

  should("open custom URL", async () => {
    await Settings.set("newTabDestination", Settings.newTabDestinations.customUrl);
    await BackgroundCommands.createTab(requestStub);
    // If a specific custom URL isn't provided, the browser's new tab page will be used.
    // The URL argument to chrome.tabs.create is omitted when we want to use the browser's NTP.
    assert.isTrue(tabCreated != null);
    assert.equal(undefined, tabCreated.url);

    await Settings.set("newTabCustomUrl", "http://example.com");
    await BackgroundCommands.createTab(requestStub);
    assert.equal("http://example.com", tabCreated.url);
  });

  teardown(() => {
    tabCreated = null;
    Settings.clear();
  });
});

context("Next zoom level", () => {
  const cases = [
    ["zoom in 0 times", 1.00, 0, 1.00],
    ["zoom in 1", 1.00, 1, 1.15],
    ["zoom out 1", 1.00, -1, 0.85],
    ["zoom in 2", 1.00, 2, 1.25],
    ["zoom out 2", 1.00, -2, 0.75],
    ["zoom in from between values", 1.05, 1, 1.15],
    ["zoom out from between values", 1.05, -1, 1.00],
    ["zoom in past the maximum", 1.00, 15, 3.00],
    ["zoom out past the minimum", 1.00, -15, 0.50],
    ["zoom in from below the minimum", 0.01, 1, 0.50],
    ["zoom out from below the minimum", 0.01, -1, 0.50],
    ["zoom in from above the maximum", 9.99, 1, 3.00],
    ["zoom out from above the maximum", 9.99, -1, 3.00],
    ["allow for floating point error", 1.7499999999999998, 1, 2.00],
  ];
  for (const [name, currentZoom, steps, expected] of cases) {
    should(name, () => assert.equal(expected, nextZoomLevel(currentZoom, steps)));
  }
});

context("Selecting frames", () => {
  should("nextFrame", async () => {
    const focusedFrames = [];
    stub(chrome.webNavigation, "getAllFrames", () => [{ frameId: 1 }, { frameId: 2 }]);
    stub(
      chrome.tabs,
      "sendMessage",
      testHelper.withPromise((_tabId, message, options) => {
        if (message.handler == "getFocusStatus") {
          return { focused: options.frameId == 2, focusable: true };
        } else if (message.handler == "focusFrame") {
          focusedFrames.push(options.frameId);
        }
      }),
    );

    await BackgroundCommands.nextFrame(1, 0);
    assert.equal([1], focusedFrames);
  });
});
