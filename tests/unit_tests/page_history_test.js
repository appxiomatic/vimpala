import "./test_helper.js";
import "../../extension/lib/settings.js";
import { pageHistory } from "../../extension/background_scripts/page_history.js";

context("page history", () => {
  setup(async () => {
    await chrome.storage.local.clear();
    await Settings.load();
  });

  teardown(async () => {
    await Settings.clear();
  });

  const page = { url: "https://a.com", title: "A", incognito: false };
  const urls = async () => (await pageHistory.search()).map((e) => e.url);

  should("record nothing by default", async () => {
    await pageHistory.recordVisit(page);
    assert.equal([], await urls());
  });

  should("record each URL once, most recent first", async () => {
    await Settings.set("rememberHistory", true);
    await pageHistory.recordVisit(page);
    await pageHistory.recordVisit({ url: "https://b.com", title: "B" });
    await pageHistory.recordVisit(page);
    assert.equal(["https://a.com", "https://b.com"], await urls());
  });

  should("skip private tabs and non-web pages", async () => {
    await Settings.set("rememberHistory", true);
    await pageHistory.recordVisit({ ...page, incognito: true });
    await pageHistory.recordVisit({ url: "safari-web-extension://ID/pages/options.html" });
    await pageHistory.recordVisit({ url: undefined });
    assert.equal([], await urls());
  });

  should("erase everything when cleared", async () => {
    await Settings.set("rememberHistory", true);
    await pageHistory.recordVisit(page);
    await pageHistory.clear();
    assert.equal([], await urls());
  });
});
