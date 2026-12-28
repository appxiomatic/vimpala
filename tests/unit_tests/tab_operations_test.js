import "./test_helper.js";
import "../../extension/lib/settings.js";
import * as to from "../../extension/background_scripts/tab_operations.js";

context("TabOperations openurlInCurrentTab", () => {
  setup(async () => await Settings.load());
  teardown(async () => await Settings.clear());

  should("open a regular URL", async () => {
    let url = null;
    stub(chrome.tabs, "update", (_id, args) => {
      url = args.url;
    });
    const expected = "http://example.com";
    await to.openUrlInCurrentTab({ url: expected });
    assert.equal(expected, url);
  });

  should("open a non-URL in the default search engine", async () => {
    let url = null;
    stub(chrome.tabs, "update", (_id, args) => {
      url = args.url;
    });
    await to.openUrlInCurrentTab({ url: "example query" });
    assert.equal("https://www.google.com/search?q=example%20query", url);

    await Settings.set("searchUrl", "https://duckduckgo.com/?q=%s");
    await to.openUrlInCurrentTab({ url: "example query" });
    assert.equal("https://duckduckgo.com/?q=example%20query", url);
  });

  should("open a javascript URL", async () => {
    let details = null;
    // NOTE(philc): This is a shallow test.
    stub(chrome.scripting, "executeScript", (_details) => {
      details = _details;
    });
    const expected = "javascript:console.log('hello')";
    await to.openUrlInCurrentTab({ url: expected }, { frameId: 0 });
    assert.equal(expected, details.args[0]);
  });

  should("allow opening a javascript URL requested from the vomnibar's iframe", async () => {
    let details = null;
    stub(chrome.scripting, "executeScript", (_details) => {
      details = _details;
    });
    const expected = "javascript:console.log('hello')";
    // The vomnibar's iframe is a distinct frame with its own (non-zero) frameId, so it's
    // identified as trusted via its safari-web-extension:// URL rather than via frameId.
    const sender = { frameId: 7, url: "safari-web-extension://ID/pages/vomnibar_page.html" };
    await to.openUrlInCurrentTab({ url: expected }, sender);
    assert.equal(expected, details.args[0]);
  });

  should("disallow opening a javascript URL requested from an untrusted subframe", async () => {
    let called = false;
    stub(console, "warn", () => {}); // Silence the warning during this test.
    stub(chrome.scripting, "executeScript", () => {
      called = true;
    });
    const url = "javascript:console.log('hello')";
    // Simulates a cross-origin subframe (not the top frame, not one of Vimium's own pages).
    const sender = { frameId: 5, url: "https://attacker.example.com/iframe.html" };
    await to.openUrlInCurrentTab({ url }, sender);
    assert.isFalse(called);
  });
});

context("TabOperations openUrlInNewTab", () => {
  setup(async () => await Settings.load());
  teardown(async () => await Settings.clear());

  should("open a regular URL", async () => {
    let config = null;
    stub(chrome.tabs, "create", (_config) => {
      config = _config;
      const newTab = { url: config.url };
      return newTab;
    });
    const expected = "http://example.com";
    const tab = await to.openUrlInNewTab({
      tab: { index: 1 },
      position: "after",
      url: expected,
    });
    assert.equal(2, config.index);
    assert.equal(expected, tab.url);
  });

  should("open a non-URL in the default search engine", async () => {
    let createConfig;
    stub(chrome.tabs, "create", (config) => {
      createConfig = config;
      return { id: config.index };
    });
    await to.openUrlInNewTab({ tab: { index: 1 }, position: "after", url: "example query" });
    assert.equal("https://www.google.com/search?q=example%20query", createConfig.url);
    assert.equal(2, createConfig.index);
  });
});
