// Safari has no chrome.sessions API, so we keep our own list of closed tabs for `restoreTab`.
//
// By the time tabs.onRemoved fires, the tab's URL can no longer be queried. So we also keep the last
// known URL of every open tab. Both live in chrome.storage.session: they survive the background page
// being unloaded, and are gone when Safari quits. Private tabs are never recorded.

const maxClosedTabs = 50;

// Each operation reads, changes and writes storage, so run them one at a time.
let queue = Promise.resolve();
function enqueue(fn) {
  const result = queue.then(fn);
  queue = result.catch((error) => console.error("closed_tabs.js:", error));
  return result;
}

async function load() {
  const { openTabs = {}, closedTabs = [] } = await chrome.storage.session.get([
    "openTabs",
    "closedTabs",
  ]);
  return { openTabs, closedTabs };
}

function record(openTabs, tab) {
  if (tab.incognito || !/^(https?|file):/.test(tab.url ?? "")) {
    delete openTabs[tab.id];
  } else {
    openTabs[tab.id] = { url: tab.url, index: tab.index, windowId: tab.windowId };
  }
}

export function onTabUpdated(tab) {
  return enqueue(async () => {
    const { openTabs } = await load();
    record(openTabs, tab);
    await chrome.storage.session.set({ openTabs });
  });
}

export function onTabRemoved(tabId) {
  return enqueue(async () => {
    const { openTabs, closedTabs } = await load();
    const tab = openTabs[tabId];
    if (!tab) {
      return;
    }
    delete openTabs[tabId];
    closedTabs.push(tab);
    await chrome.storage.session.set({ openTabs, closedTabs: closedTabs.slice(-maxClosedTabs) });
  });
}

// Reopens the most recently closed tab. Returns the new tab, or null if there's nothing to restore.
export function restore() {
  return enqueue(async () => {
    const { closedTabs } = await load();
    const closed = closedTabs.pop();
    if (!closed) {
      return null;
    }
    await chrome.storage.session.set({ closedTabs });
    const { url, index, windowId } = closed;
    try {
      return await chrome.tabs.create({ url, index, windowId });
    } catch {
      // The tab's window has since been closed.
      return await chrome.tabs.create({ url });
    }
  });
}

export function init() {
  chrome.tabs.onUpdated.addListener((_tabId, _changeInfo, tab) => onTabUpdated(tab));
  chrome.tabs.onRemoved.addListener((tabId) => onTabRemoved(tabId));
  // Learn about the tabs which were open before we started. Tabs which are missing here are kept: the
  // background page may have been woken up precisely because one of them is being closed.
  enqueue(async () => {
    const tabs = await chrome.tabs.query({});
    const { openTabs } = await load();
    for (const tab of tabs) {
      record(openTabs, tab);
    }
    await chrome.storage.session.set({ openTabs });
  });
}
