import * as testHelper from "./test_helper.js";
import "./test_chrome_stubs.js";
import * as optionsPage from "../../extension/pages/options.js";

context("options page", () => {
  setup(async () => {
    await testHelper.jsdomStub("pages/options.html");
    await optionsPage.init();
  });

  teardown(async () => {
    await Settings.clear();
  });

  should("populate the form fields with the settings", () => {
    const settings = Settings.getSettings();
    const field = optionsPage.getEl("keyMappings");
    assert.isTrue(Settings.defaultOptions.keyMappings.length > 0);
    assert.equal(Settings.defaultOptions.keyMappings, settings.keyMappings);
    assert.equal(settings.keyMappings, field.value);
  });

  should("show validation errors for invalid fields on save", async () => {
    const el = optionsPage.getEl("keyMappings");
    assert.isFalse(el.classList.contains("validation-error"));
    assert.equal(0, document.querySelectorAll(".validation-message").length);

    el.value = "invalid-mapping-statement";
    await optionsPage.save();
    assert.isTrue(el.classList.contains("validation-error"));

    const messageEls = document.querySelectorAll(".validation-message");
    assert.equal(1, messageEls.length);
    assert.isTrue(messageEls[0].innerHTML.includes(el.value));
  });

  should("show exclusion rule editor for exclusion rules", async () => {
    const rule = {
      passKeys: "",
      pattern: "example.com",
    };
    await Settings.set("exclusionRules", [rule]);
    await optionsPage.init();
    const el = document.querySelector("#exclusion-rules input[name=pattern]");
    assert.equal("example.com", el.value);
  });

  should("save valid changes, but not those with errors", async () => {
    optionsPage.getEl("smoothScroll").checked = false;
    optionsPage.getEl("scrollStepSize").value = "0";
    await optionsPage.save();
    assert.isFalse(Settings.get("smoothScroll"));
    assert.equal(Settings.defaultOptions.scrollStepSize, Settings.get("scrollStepSize"));
    optionsPage.getEl("scrollStepSize").value = "80";
    await optionsPage.save();
    assert.equal(80, Settings.get("scrollStepSize"));
  });

  should("keep both changes when saves overlap", async () => {
    optionsPage.getEl("smoothScroll").checked = false;
    const firstSave = optionsPage.save();
    optionsPage.getEl("hideHud").checked = true;
    await Promise.all([firstSave, optionsPage.save()]);
    assert.isFalse(Settings.get("smoothScroll"));
    assert.isTrue(Settings.get("hideHud"));
  });

  should("keep changes which were made elsewhere", async () => {
    const rules = [{ passKeys: "", pattern: "example.com" }];
    optionsPage.getEl("searchUrl").value = "https://example.com/?q=";
    await Settings.set("exclusionRules", rules);
    optionsPage.updateFormFromSettings();
    assert.equal("https://example.com/?q=", optionsPage.getEl("searchUrl").value);
    assert.equal("example.com", document.querySelector("#exclusion-rules [name=pattern]").value);
    await optionsPage.save();
    assert.equal(rules, Settings.get("exclusionRules"));
    assert.equal("https://example.com/?q=", Settings.get("searchUrl"));
  });

  should("offer every theme, and save the chosen one", async () => {
    const els = Array.from(document.querySelectorAll("[name=theme]"));
    assert.equal(Object.keys(Themes.themes), els.map((el) => el.value));
    assert.equal("default", els.find((el) => el.checked).value);
    els.find((el) => el.value == "nord").checked = true;
    await optionsPage.save();
    assert.equal("nord", Settings.get("theme"));
  });

  should("show the default theme if the stored one is unknown", async () => {
    await Settings.set("theme", "from-the-future");
    await optionsPage.init();
    assert.equal("default", document.querySelector("[name=theme]:checked").value);
  });

  should("only show the URL of custom search engines", async () => {
    const container = document.querySelector("#search-url-container");
    assert.isTrue(container.hidden);
    optionsPage.getEl("searchUrl").value = "https://example.com/?q=";
    await optionsPage.save();
    assert.isFalse(container.hidden);
    assert.equal("", document.querySelector("#search-engine").value);
  });

  context("backup", () => {
    should("exclude settings which are default values", () => {
      const settings = JSON.parse(optionsPage.prepareBackupSettings());
      // This should exclude all values which are defaults.
      assert.equal(["settingsVersion"], Object.keys(settings));
    });

    should("include settings which have changed from the default", () => {
      optionsPage.getEl("keyMappings").value = "map a scrollUp";
      const settings = JSON.parse(optionsPage.prepareBackupSettings());
      assert.equal(["keyMappings", "settingsVersion"], Object.keys(settings));
      assert.equal("map a scrollUp", settings.keyMappings);
    });

    should("export settings with sorted keys", () => {
      optionsPage.getEl("linkHintCharacters").value = "abcd";
      optionsPage.getEl("keyMappings").value = "map a scrollUp";
      const settings = JSON.parse(optionsPage.prepareBackupSettings());
      assert.equal(["keyMappings", "linkHintCharacters", "settingsVersion"], Object.keys(settings));
    });

    should("include exclusion rules", async () => {
      const rule = {
        passKeys: "",
        pattern: "example.com",
      };
      await Settings.set("exclusionRules", [rule]);
      await optionsPage.init();
      const settings = JSON.parse(optionsPage.prepareBackupSettings());
      assert.equal([rule], settings["exclusionRules"]);
    });
  });
});
