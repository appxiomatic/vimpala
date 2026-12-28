import "./test_helper.js";
import * as closedTabs from "../../extension/background_scripts/closed_tabs.js";

context("closed tabs", () => {
  let created;

  setup(async () => {
    await chrome.storage.session.clear();
    created = [];
    stub(chrome.tabs, "create", (config) => {
      created.push(config);
      return Promise.resolve({ id: 100 });
    });
  });

  const tab = (id, url, options) => ({ id, url, index: id, windowId: 1, incognito: false, ...options });

  should("restore closed tabs, most recent first", async () => {
    await closedTabs.onTabUpdated(tab(1, "https://a.com"));
    await closedTabs.onTabUpdated(tab(2, "https://b.com"));
    await closedTabs.onTabRemoved(1);
    await closedTabs.onTabRemoved(2);
    await closedTabs.restore();
    await closedTabs.restore();
    assert.equal(["https://b.com", "https://a.com"], created.map((c) => c.url));
    assert.equal(2, created[0].index);
    assert.equal(null, await closedTabs.restore());
  });

  should("use the tab's last URL", async () => {
    await closedTabs.onTabUpdated(tab(1, "https://a.com"));
    await closedTabs.onTabUpdated(tab(1, "https://a.com/2"));
    await closedTabs.onTabRemoved(1);
    await closedTabs.restore();
    assert.equal("https://a.com/2", created[0].url);
  });

  should("never record private tabs", async () => {
    await closedTabs.onTabUpdated(tab(1, "https://a.com", { incognito: true }));
    await closedTabs.onTabRemoved(1);
    assert.equal(null, await closedTabs.restore());
  });

  should("restore into another window when the tab's window is gone", async () => {
    stub(chrome.tabs, "create", (config) => {
      if (config.windowId != null) {
        return Promise.reject(new Error("Window not found"));
      }
      created.push(config);
      return Promise.resolve({ id: 100 });
    });
    await closedTabs.onTabUpdated(tab(1, "https://a.com"));
    await closedTabs.onTabRemoved(1);
    await closedTabs.restore();
    assert.equal([{ url: "https://a.com" }], created);
  });
});
