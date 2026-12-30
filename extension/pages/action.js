// The toolbar button's popup. It turns Vimpala off for the current website, or leaves some keys to it, by
// changing the exclusion rules. The settings have an editor for all of the rules.

import "../lib/utils.js";
import "../lib/settings.js";

// Returns whether a rule applies to the URL. This is the same as in background_scripts/exclusions.js.
function matches(rule, url) {
  try {
    return rule.pattern != "" && new RegExp("^" + rule.pattern.replace(/\*/g, ".*") + "$").test(url);
  } catch {
    return false;
  }
}

// Returns a pattern which matches the URL's website.
export function getWebsitePattern(url) {
  if (/^https?:\/\/./.test(url)) {
    // Note: IPv6 host addresses contain "[" and "]", which must be escaped.
    const host = url.split("/", 3)[2].replace("[", "\\[").replace("]", "\\]");
    return `https?://${host}/*`;
  } else if (/^[a-z]{3,}:\/\/./.test(url)) {
    return url.split("/", 3).join("/") + "/*";
  } else {
    return url + "*";
  }
}

// Describes how the rules affect the URL:
// - isEnabled: whether any keys work.
// - passKeys: the keys which are left to this website, by a rule which is only for it.
// - otherRule: a rule for other pages too which turns Vimpala off here, if any. We don't change such rules
//   from here, because that would affect other websites.
// - otherPassKeys: the keys which such rules leave to the page.
export function getState(rules, url) {
  const pattern = getWebsitePattern(url);
  const matching = rules.filter((rule) => matches(rule, url));
  const others = matching.filter((rule) => rule.pattern != pattern);
  return {
    isEnabled: matching.every((rule) => rule.passKeys),
    passKeys: matching.find((rule) => rule.pattern == pattern && rule.passKeys)?.passKeys ?? "",
    otherRule: others.find((rule) => !rule.passKeys),
    otherPassKeys: others.map((rule) => rule.passKeys).join(""),
  };
}

// Returns the rules with this website's own replaced.
export function setWebsiteRule(rules, url, { isEnabled, passKeys }) {
  const pattern = getWebsitePattern(url);
  const others = rules.filter((rule) => rule.pattern != pattern);
  if (!isEnabled) {
    return [...others, { passKeys: "", pattern }];
  }
  return passKeys ? [...others, { passKeys, pattern }] : others;
}

async function isRunningInTab(tabId) {
  try {
    // There is no handler in our content script for this message, but that's OK. If there's no content
    // script in the tab, then sending any message is an error.
    await chrome.tabs.sendMessage(tabId, { handler: "isVimiumInstalledInTab" });
    return true;
  } catch {
    return false;
  }
}

const $ = (selector) => document.querySelector(selector);

function showStatus(text, className) {
  $("#status").textContent = text;
  $("#status").className = className;
}

export function render(url) {
  const { isEnabled, passKeys, otherRule, otherPassKeys } = getState(
    Settings.get("exclusionRules"),
    url,
  );
  if (!isEnabled) {
    showStatus("Off on this website", "off");
  } else if (passKeys || otherPassKeys) {
    showStatus(`On, except for ${Utils.distinctCharacters(passKeys + otherPassKeys)}`, "some");
  } else {
    showStatus("On", "on");
  }

  // Our own pages have a random ID as their host.
  const isOurs = url.startsWith(chrome.runtime.getURL(""));
  $("#hostname").textContent = isOurs ? "Vimpala's own pages" : url.split("/")[2] || url;
  $("#enabled").checked = isEnabled;
  $("#enabled").disabled = otherRule != null;
  $("#pass-keys-container").hidden = !isEnabled;
  if (document.activeElement != $("#pass-keys")) {
    $("#pass-keys").value = passKeys;
  }

  const note = $("#other-rules");
  note.hidden = !otherRule && !otherPassKeys;
  const link = document.createElement("a");
  link.href = "options.html#websites";
  link.target = "_blank";
  link.textContent = "Edit rules";
  const reason = otherRule
    ? `Turned off by the rule ${otherRule.pattern}, which is also for other pages. `
    : `Other rules also ignore these keys here: ${otherPassKeys}. `;
  note.replaceChildren(reason, link);
}

async function init() {
  await Settings.onLoaded();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url || !await isRunningInTab(tab.id)) {
    showStatus("Not running on this page", "off");
    $("#not-running").hidden = false;
    return;
  }

  // Changes apply at once.
  let passKeysTimer = null;
  const save = async () => {
    clearTimeout(passKeysTimer);
    const rules = setWebsiteRule(Settings.get("exclusionRules"), tab.url, {
      isEnabled: $("#enabled").checked,
      passKeys: $("#pass-keys").value.trim(),
    });
    await Settings.set("exclusionRules", rules);
    render(tab.url);
  };
  $("#enabled").addEventListener("change", save);
  $("#pass-keys").addEventListener("change", save);
  $("#pass-keys").addEventListener("input", () => {
    // Save while the user types, because closing the popup doesn't end the editing of the field.
    clearTimeout(passKeysTimer);
    passKeysTimer = setTimeout(save, 200);
  });

  render(tab.url);
  $("#website").hidden = false;
}

const testEnv = globalThis.window == null;
if (!testEnv) {
  document.addEventListener("DOMContentLoaded", init);
}
