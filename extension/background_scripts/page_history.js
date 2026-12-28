// Safari does not let extensions read the browser's history. If the user turns on the
// "rememberHistory" setting, we keep our own list of visited pages so the Vomnibar can search it.
//
// - It is off by default, because it is a second copy of the user's browsing history which "Clear
//   History" in Safari does not clear.
// - It stays in chrome.storage.local, on this Mac. Turning the setting off erases it.
// - Pages in private windows are never recorded.
//
// The interface mirrors the parts of chrome.history which completers.js uses.

const storageKey = "pageHistory";
const maxEntries = 2000;

class Event {
  listeners = new Set();
  addListener(fn) {
    this.listeners.add(fn);
  }
  removeListener(fn) {
    this.listeners.delete(fn);
  }
  dispatch(arg) {
    for (const fn of this.listeners) {
      fn(arg);
    }
  }
}

const onVisited = new Event();
const onVisitRemoved = new Event();

let queue = Promise.resolve();
function enqueue(fn) {
  const result = queue.then(fn);
  queue = result.catch((error) => console.error("page_history.js:", error));
  return result;
}

async function load() {
  return (await chrome.storage.local.get(storageKey))[storageKey] ?? [];
}

// Returns every entry, most recent first.
async function search() {
  await queue;
  return await load();
}

function clear() {
  return enqueue(async () => {
    if ((await load()).length == 0) {
      return;
    }
    await chrome.storage.local.remove(storageKey);
    onVisitRemoved.dispatch({ allHistory: true });
  });
}

function recordVisit(tab) {
  return enqueue(async () => {
    await Settings.onLoaded();
    if (!Settings.get("rememberHistory") || tab.incognito || !/^https?:/.test(tab.url ?? "")) {
      return;
    }
    const entry = { url: tab.url, title: tab.title ?? "", lastVisitTime: Date.now() };
    const others = (await load()).filter((e) => e.url != tab.url);
    const entries = [entry, ...others];
    const expired = entries.splice(maxEntries);
    await chrome.storage.local.set({ [storageKey]: entries });
    onVisited.dispatch(entry);
    if (expired.length > 0) {
      onVisitRemoved.dispatch({ allHistory: false, urls: expired.map((e) => e.url) });
    }
  });
}

function init() {
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
    if (changeInfo.status == "complete" || changeInfo.title != null) {
      recordVisit(tab);
    }
  });
  Settings.addEventListener("change", () => {
    if (!Settings.get("rememberHistory")) {
      clear();
    }
  });
}

// This is an object, rather than separate exports, so that tests can stub its properties.
export const pageHistory = { onVisited, onVisitRemoved, search, clear, recordVisit, init };
