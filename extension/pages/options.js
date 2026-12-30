import "./all_content_scripts.js";
import * as exclusionRulesEditor from "./exclusion_rules_editor.js";
import * as commands from "../background_scripts/commands.js";
import * as userSearchEngines from "../background_scripts/user_search_engines.js";

const options = {
  appearance: "option",
  customHintColors: "boolean",
  filterLinkHints: "boolean",
  grabBackFocus: "boolean",
  hideHud: "boolean",
  hintBackgroundColor: "string",
  hintSize: "option",
  hintTextColor: "string",
  ignoreKeyboardLayout: "boolean",
  keyMappings: "string",
  linkHintCharacters: "string",
  linkHintNumbers: "string",
  newTabCustomUrl: "string",
  newTabDestination: "string",
  nextPatterns: "string",
  openVomnibarOnNewTabPage: "boolean",
  previousPatterns: "string",
  regexFindMode: "boolean",
  rememberHistory: "boolean",
  scrollStepSize: "number",
  searchEngines: "string",
  searchUrl: "string",
  settingsVersion: "string", // This is a hidden field.
  smoothScroll: "boolean",
  theme: "option",
  userDefinedLinkHintCss: "string",
  waitForEnterForFilteredHints: "boolean",
};

// The form's values as of when they last matched the stored settings. We only save what differs from
// this, so that changes made elsewhere in the meantime, such as in the toolbar's popup, aren't lost.
let savedValues = {};

export async function init() {
  await Settings.onLoaded();
  savedValues = {};

  createThemePicker();
  createPreviewHints();

  // Settings apply as soon as they're changed, as in other Mac and iPad apps. Text applies once the
  // user has finished editing it, because it can mean something else until then. E.g. on the way to
  // typing "*.example.com", the pattern "*" would exclude every website.
  let colorTimer = null;
  for (const el of document.querySelectorAll("main input[name], main textarea, main select")) {
    if (el.type == "color") {
      // The color picker sends many of these while the user drags.
      el.addEventListener("input", () => {
        clearTimeout(colorTimer);
        colorTimer = setTimeout(save, 100);
      });
    }
    el.addEventListener("change", () => save());
  }

  const rulesTable = document.querySelector("#exclusion-rules");
  rulesTable.addEventListener("change", () => save());
  exclusionRulesEditor.Editor.init();
  exclusionRulesEditor.Editor.addEventListener("input", () => {
    const isTyping = rulesTable.contains(document.activeElement) &&
      document.activeElement.tagName == "INPUT";
    if (!isTyping) {
      save();
    }
  });

  // Switching to another tab or app doesn't end the editing of a field, so save its text then too.
  window.addEventListener("blur", () => save());
  window.addEventListener("pagehide", () => save());

  // Show an error once the user leaves the field, even if its text is as it was saved.
  document.addEventListener("focusout", () => showValidationErrors());

  getEl("customHintColors").addEventListener("click", (event) => {
    if (event.target.checked) {
      startFromThemeHintColors();
    }
  });

  getEl("rememberHistory").addEventListener("click", (event) => {
    const isTurnedOff = !event.target.checked;
    if (isTurnedOff && !confirm("Turn off and erase Vimpala's list of visited pages?")) {
      event.preventDefault();
    }
  });

  document.querySelector("#clear-page-history").addEventListener("click", async () => {
    if (confirm("Clear Vimpala's list of visited pages? Safari's own history isn't affected.")) {
      await chrome.runtime.sendMessage({ handler: "clearPageHistory" });
      await showPageHistoryCount();
    }
  });
  // The user can visit pages in other tabs in the meantime.
  window.addEventListener("focus", showPageHistoryCount);
  showPageHistoryCount();

  const searchEngine = document.querySelector("#search-engine");
  searchEngine.addEventListener("change", () => {
    const isCustom = searchEngine.value == "";
    if (isCustom) {
      showElement(document.querySelector("#search-url-container"), true);
      getEl("searchUrl").select();
    } else {
      getEl("searchUrl").value = searchEngine.value;
      save();
    }
  });

  for (const el of document.querySelectorAll("[data-reset]")) {
    el.addEventListener("click", () => {
      replaceText(getEl(el.dataset.reset), Settings.defaultOptions[el.dataset.reset]);
      save();
    });
  }

  document.querySelector("#download-backup").addEventListener("click", (event) => {
    const blob = new Blob([prepareBackupSettings()], { type: "application/json" });
    event.currentTarget.href = URL.createObjectURL(blob);
  });
  document.querySelector("#upload-backup").addEventListener("change", (event) => {
    restoreBackup(event.target.files[0]);
  });

  window.addEventListener("hashchange", () => {
    window.scrollTo(0, 0);
    showPane();
  });
  showPane();

  updateFormFromSettings();
}

export function getEl(optionName) {
  return document.querySelector(`*[name="${optionName}"]`);
}

// Shows the pane which is named in the URL, such as "options.html#search". The URL can also name a
// heading in it, such as "#advanced/custom-css".
function showPane() {
  const [pane, heading] = window.location.hash.slice(1).split("/");
  const links = Array.from(document.querySelectorAll("#sidebar a[href^='#']"));
  const current = links.find((el) => el.hash == `#${pane}`) ?? links[0];
  for (const link of links) {
    const isCurrent = link == current;
    showElement(document.querySelector(`#pane-${link.hash.slice(1)}`), isCurrent);
    if (isCurrent) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
  // In narrow windows, the sidebar scrolls sideways.
  current.scrollIntoView?.({ block: "nearest", inline: "center" });
  if (heading) {
    document.getElementById(heading)?.scrollIntoView?.();
  }
}

async function showPageHistoryCount() {
  const count = await chrome.runtime.sendMessage({ handler: "getPageHistoryCount" }) ?? 0;
  document.querySelector("#page-history-count").textContent = count == 0
    ? "None yet"
    : count == 1
    ? "1 page"
    : `${count.toLocaleString()} pages`;
  document.querySelector("#clear-page-history").disabled = count == 0;
}

// Replaces a field's text such that the user can undo it.
function replaceText(el, text) {
  el.focus();
  el.select();
  const command = text == "" ? "delete" : "insertText";
  if (!document.execCommand?.(command, false, text)) {
    el.value = text;
  }
}

const darkModeQuery = globalThis.matchMedia?.("(prefers-color-scheme: dark)");

// Returns the palette of the theme which is in use, given the chosen appearance.
function getPalette(theme, settings) {
  const isDark = settings.appearance == "dark" ||
    (settings.appearance != "light" && darkModeQuery?.matches);
  return isDark ? theme.dark : theme.light;
}

// Exposes a palette's colors to options.css.
function setPaletteProperties(el, palette) {
  for (const [name, value] of Object.entries(Themes.getVariables(palette, false))) {
    el.style.setProperty(name, value);
  }
}

function createThemePicker() {
  const container = document.querySelector("#themes");
  container.replaceChildren();
  const template = document.querySelector("#theme-template").content;
  for (const [key, theme] of Object.entries(Themes.themes)) {
    const el = template.cloneNode(true);
    el.querySelector("input").value = key;
    el.querySelector(".name").textContent = theme.name;
    const [first, second] = el.querySelectorAll("b");
    first.textContent = "F";
    second.textContent = "J";
    container.appendChild(el);
  }
}

// Adds link hints to the preview, with the same markup as in link_hints.js, so that the user's CSS
// applies to them.
function createPreviewHints() {
  const hints = ["SA", "DF", "JK"];
  document.querySelectorAll(".preview-link").forEach((link, i) => {
    link.querySelector(".preview-hint-container")?.remove();
    const container = document.createElement("div");
    container.className = "preview-hint-container";
    const marker = document.createElement("div");
    marker.className = "vimium-reset internal-vimium-hint-marker vimiumHintMarker";
    for (const char of hints[i]) {
      const span = document.createElement("span");
      span.className = "vimium-reset";
      span.textContent = char;
      marker.appendChild(span);
    }
    container.appendChild(marker);
    link.appendChild(container);
  });
}

// When the user first turns on custom colors, start from those which they already see.
function startFromThemeHintColors() {
  const names = ["hintBackgroundColor", "hintTextColor"];
  if (names.every((name) => getEl(name).value == Settings.defaultOptions[name])) {
    const settings = getSettingsFromForm();
    const palette = getPalette(Themes.get(settings.theme), settings);
    getEl("hintBackgroundColor").value = palette.hint;
    getEl("hintTextColor").value = palette.hintText;
  }
}

function setFormValue(optionName, value) {
  if (optionName == "exclusionRules") {
    exclusionRulesEditor.Editor.setForm(value);
    return;
  }
  switch (options[optionName]) {
    case "boolean":
      getEl(optionName).checked = value;
      break;
    case "number":
    case "string":
      getEl(optionName).value = value;
      break;
    case "option": {
      // The value can be unknown if it comes from the backup of a later version.
      const els = Array.from(document.querySelectorAll(`input[name="${optionName}"]`));
      const find = (v) => els.find((el) => el.value == v);
      (find(value) ?? find(Settings.defaultOptions[optionName])).checked = true;
      break;
    }
    default:
      throw new Error(`Unrecognized option type ${options[optionName]}`);
  }
}

const isEqual = (a, b) => JSON.stringify(a) == JSON.stringify(b);

// Shows the stored settings, except in the fields which have unsaved changes.
export function updateFormFromSettings() {
  const settings = Settings.getSettings();
  const formValues = getSettingsFromForm();
  for (const name of [...Object.keys(options), "exclusionRules"]) {
    const isUnsaved = name in savedValues && !isEqual(formValues[name], savedValues[name]);
    if (isUnsaved) {
      continue;
    }
    // Leave fields alone if they're up to date, to keep the cursor's position in them.
    if (!(name in savedValues) || !isEqual(formValues[name], settings[name])) {
      setFormValue(name, settings[name]);
    }
    // Read the value back from the form, which can normalize it.
    savedValues[name] = getSettingsFromForm()[name];
  }
  updateView();
}

function getSettingsFromForm() {
  const settings = {};
  for (const [optionName, optionType] of Object.entries(options)) {
    const el = getEl(optionName);
    let value;
    switch (optionType) {
      case "boolean":
        value = el.checked;
        break;
      case "number":
        value = parseFloat(el.value);
        break;
      case "string":
        value = el.value.trim();
        break;
      case "option": {
        const optionEl = document.querySelector(`input[name="${optionName}"]:checked`);
        value = optionEl?.value ?? Settings.defaultOptions[optionName];
        break;
      }
      default:
        throw new Error(`Unrecognized option type ${optionType}`);
    }
    if (value !== null) {
      settings[optionName] = value;
    }
  }
  if (settings["linkHintCharacters"] != null) {
    settings["linkHintCharacters"] = settings["linkHintCharacters"].toLowerCase();
  }
  settings["exclusionRules"] = exclusionRulesEditor.Editor.getRules();
  return settings;
}

function getValidationErrors() {
  const results = {};
  let text, parsed;

  // keyMappings field.
  text = getEl("keyMappings").value.trim();
  parsed = commands.KeyMappingsParser.parse(text);
  if (parsed.validationErrors.length > 0) {
    results["keyMappings"] = parsed.validationErrors.join("\n");
  }

  // searchEngines field.
  text = getEl("searchEngines").value.trim();
  parsed = userSearchEngines.parseConfig(text);
  if (parsed.validationErrors.length > 0) {
    results["searchEngines"] = parsed.validationErrors.join("\n");
  }

  // linkHintCharacters field.
  text = getEl("linkHintCharacters").value.trim().toLowerCase();
  if (text != removeDuplicateChars(text)) {
    results["linkHintCharacters"] = "This cannot contain duplicate characters.";
  } else if (text.length <= 1) {
    results["linkHintCharacters"] = "This must be at least two characters long.";
  }

  // linkHintNumbers field.
  text = getEl("linkHintNumbers").value.trim();
  if (text != removeDuplicateChars(text)) {
    results["linkHintNumbers"] = "This cannot contain duplicate characters.";
  } else if (text.length <= 1) {
    results["linkHintNumbers"] = "This must be at least two characters long.";
  }

  // scrollStepSize field.
  if (!(parseFloat(getEl("scrollStepSize").value) > 0)) {
    results["scrollStepSize"] = "This must be a number greater than zero.";
  }

  return results;
}

function addValidationMessage(el, message) {
  el.classList.add("validation-error");
  el.setAttribute("aria-invalid", "true");
  const messageEl = document.createElement("div");
  messageEl.classList.add("validation-message");
  messageEl.textContent = `${message}\nThis change isn't saved yet.`;
  el.closest(".row").appendChild(messageEl);
}

// Shows which fields have errors, and returns these errors.
function showValidationErrors() {
  // Remove all previous validation errors.
  for (const el of document.querySelectorAll(".validation-error")) {
    el.classList.remove("validation-error");
    el.removeAttribute("aria-invalid");
  }
  for (const el of document.querySelectorAll(".validation-message")) {
    el.remove();
  }

  const errors = getValidationErrors();
  for (const [optionName, message] of Object.entries(errors)) {
    const el = getEl(optionName);
    addValidationMessage(el, message);
  }
  return errors;
}

function removeDuplicateChars(str) {
  const seen = new Set();
  let result = "";
  for (const char of str) {
    if (!seen.has(char)) {
      result += char;
      seen.add(char);
    }
  }
  return result;
}

// Each save writes all of the settings, so they must not overlap.
let lastSave = Promise.resolve();

// Saves the fields which have changed, other than those with errors.
export async function save() {
  const errors = showValidationErrors();
  const formValues = getSettingsFromForm();
  const changes = {};
  for (const [name, value] of Object.entries(formValues)) {
    if (!isEqual(value, savedValues[name]) && !errors[name]) {
      changes[name] = value;
    }
  }
  updateView();
  if (Object.keys(changes).length > 0) {
    Object.assign(savedValues, globalThis.structuredClone(changes));
    lastSave = lastSave.catch(() => {})
      .then(() => Settings.setSettings({ ...Settings.getSettings(), ...changes }));
    await lastSave;
  }
}

function showElement(el, visible) {
  el.hidden = !visible;
}

// Updates everything which depends on the form's values: the previews, and which rows are shown.
function updateView() {
  const settings = getSettingsFromForm();
  const errors = getValidationErrors();
  const show = (selector, visible) => {
    for (const el of document.querySelectorAll(selector)) {
      showElement(el, visible);
    }
  };

  for (const el of document.querySelectorAll(".theme")) {
    const theme = Themes.get(el.querySelector("input").value);
    setPaletteProperties(el, getPalette(theme, settings));
  }
  show(".custom-hint-color", settings.customHintColors);
  show("#page-history", settings.rememberHistory);
  show("#custom-css-note", /HintMarker|hint-marker/.test(settings.userDefinedLinkHintCss));

  const { vimiumNewTabPage, customUrl } = Settings.newTabDestinations;
  show("#openVomnibarContainer", settings.newTabDestination == vimiumNewTabPage);
  show("#newTabCustomUrlContainer", settings.newTabDestination == customUrl);

  // Fields with errors are always shown.
  const { filterLinkHints } = settings;
  show("#link-hint-characters-container", !filterLinkHints || errors["linkHintCharacters"]);
  show("#link-hint-numbers-container", filterLinkHints || errors["linkHintNumbers"]);
  show("#wait-for-enter", filterLinkHints);

  const searchEngine = document.querySelector("#search-engine");
  const isKnown = Array.from(searchEngine.options).some((o) => o.value == settings.searchUrl);
  searchEngine.value = isKnown ? settings.searchUrl : "";
  show("#search-url-container", !isKnown || settings.searchUrl == "");
}

export function prepareBackupSettings() {
  const settings = Settings.pruneOutDefaultValues(getSettingsFromForm());
  // Serialize the JSON keys in order, so that they're stable across backups. See #4764.
  const keys = Object.keys(settings).sort();
  const sortedSettings = Object.fromEntries(keys.map((k) => [k, settings[k]]));
  // Don't use an array replacer in JSON.stringify; it filters nested object keys too, which would
  // drop nested fields inside exclusionRules (e.g. `pattern`, `passKeys`). See #4853.
  return JSON.stringify(sortedSettings, null, 2) + "\n";
}

async function restoreBackup(file) {
  if (file == null) {
    return;
  }
  const status = document.querySelector("#backup-status");
  try {
    const backup = JSON.parse(await file.text());
    if (backup == null || typeof backup != "object" || Array.isArray(backup)) {
      throw new Error("It doesn't contain settings.");
    }
    await Settings.setSettings(backup);
    // Show all of the restored settings, even in fields with unsaved changes.
    savedValues = {};
    updateFormFromSettings();
    showValidationErrors();
    status.textContent = `Imported the settings from ${file.name}.`;
  } catch (error) {
    status.textContent = `Couldn't import ${file.name}. ${error.message}`;
  }
  // Allow the same file to be chosen again.
  document.querySelector("#upload-backup").value = "";
}

const testEnv = globalThis.window == null ||
  globalThis.window.location.search.includes("dom_tests=true");
if (!testEnv) {
  document.addEventListener("DOMContentLoaded", async () => {
    await Settings.onLoaded();
    DomUtils.injectThemeVariables();
    DomUtils.injectUserCss();
    await commands.Commands.init();
    await init();
    Settings.addEventListener("change", () => updateFormFromSettings());
    darkModeQuery.addEventListener("change", () => updateView());
  });
}
