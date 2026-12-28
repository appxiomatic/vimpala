//
// Functions for opening URLs in tabs.
//

import * as bgUtils from "../background_scripts/bg_utils.js";
import "../lib/url_utils.js";

// Opens request.url in the current tab. If the URL is keywords, search for them in the default
// search engine. If the URL is a javascript: snippet, execute it in the current tab.
export async function openUrlInCurrentTab(request, sender) {
  const urlStr = await UrlUtils.convertToUrl(request.url);
  if (urlStr == null) {
    // The requested destination is not a URL, so treat it like a search query.
    chrome.tabs.update(request.tabId, { url: createDefaultSearchUrl(request.url) });
  } else if (UrlUtils.hasJavascriptProtocol(urlStr)) {
    // javascript: URLs, i.e. "bookmarklets", are always run against the tab's top-level frame.

    // Since we're using chrome.scripting.executeScript to execute the javascript, assert that the
    // request is coming from either the page's top-level frame, or one of Vimium's iframes, like
    // the Vomnibar. It should be impossible for the request to come from any other frame, but this
    // check serves as a defensive guard to prevent a compromised Vimium content script in a
    // subframe with a different origin from being able to run javascript on the main frame's
    // origin.
    const isTopFrame = sender.frameId === 0;
    const isVimiumPage = sender.url?.toLowerCase()
      .startsWith(chrome.runtime.getURL("").toLowerCase());
    if (!isTopFrame && !isVimiumPage) {
      console.warn(
        "openUrlInCurrentTab: error: a javascript: URL was requested from an untrusted frame",
        { frameId: sender.frameId, url: sender.url },
      );
      return;
    }

    // Note that when injecting JavaScript, it's subject to the site's CSP. Sites with strict CSPs
    // (like github.com, developer.mozilla.org) will raise an error when we try to run this code.
    // See https://github.com/philc/vimium/issues/4331.
    const scriptingArgs = {
      target: {
        tabId: request.tabId,
        frameIds: [0], // Run the script against the top-level frame.
      },
      func: (text) => {
        const prefix = "javascript:";
        text = text.slice(prefix.length).trim();
        // TODO(philc): Why do we try to double decode here? Discover and then document it.
        text = decodeURIComponent(text);
        try {
          text = decodeURIComponent(text);
        } catch {
          // Swallow
        }
        const el = document.createElement("script");
        el.textContent = text;
        document.head.appendChild(el);
      },
      args: [urlStr],
    };
    // The MAIN world -- where the webpage runs -- is less privileged than the ISOLATED world.
    scriptingArgs.world = "MAIN";
    chrome.scripting.executeScript(scriptingArgs);
  } else {
    // The requested destination is a regular URL.
    chrome.tabs.update(request.tabId, { url: urlStr });
  }
}

// Opens request.url in new tab and switches to it.
// Returns the created tab.
export async function openUrlInNewTab(request) {
  const urlStr = await UrlUtils.convertToUrl(request.url);
  const tabConfig = { windowId: request.tab.windowId };
  const position = request.position;
  let tabIndex = null;
  switch (position) {
    case "start":
      tabIndex = 0;
      break;
    case "before":
      tabIndex = request.tab.index;
      break;
    // `tabs.create` opens a tab at the end when it's not given an index.
    case "end":
      break;
    // "after" is the default case when there are no options.
    default:
      tabIndex = request.tab.index + 1;
  }
  if (tabIndex != null) {
    tabConfig.index = tabIndex;
  }
  tabConfig.active = request.active ?? true;
  tabConfig.openerTabId = request.tab.id;

  if (urlStr == null) {
    // The requested destination is not a URL, so treat it like a search query.
    tabConfig.url = createDefaultSearchUrl(request.url);
  } else if (urlStr != UrlUtils.chromeNewTabUrl) {
    tabConfig.url = urlStr;
  }
  // If there's no URL, Safari opens the user's own new tab page.
  return await chrome.tabs.create(tabConfig);
}

// Open request.url in new window and switch to it.
export async function openUrlInNewWindow(request) {
  const url = await UrlUtils.convertToUrl(request.url) ?? createDefaultSearchUrl(request.url);
  const winConfig = { focused: request.active ?? true };
  if (url != UrlUtils.chromeNewTabUrl) {
    winConfig.url = url;
  }
  await chrome.windows.create(winConfig);
}

// Safari has no chrome.search API, so extensions can't use the browser's default search engine. We use
// the one from our own settings instead.
export function createDefaultSearchUrl(query) {
  const searchUrl = Settings.get("searchUrl") || Settings.defaultOptions.searchUrl;
  return UrlUtils.createSearchUrl(query.trim(), searchUrl);
}
