import * as testHelper from "./test_helper.js";
import "./test_chrome_stubs.js";
import "../../extension/lib/utils.js";
import "../../extension/lib/settings.js";
import * as allCommands from "../../extension/background_scripts/all_commands.js";
import * as commandListing from "../../extension/pages/command_listing.js";

context("command listing", () => {
  setup(async () => {
    await testHelper.jsdomStub("pages/command_listing.html");
    await Settings.onLoaded();
    stub(
      chrome.storage.session,
      "get",
      testHelper.withPromise((key) => {
        if (key == "commandToOptionsToKeys") {
          const data = {
            "reload": {
              "": ["a"],
              "hard": ["b"],
            },
          };
          return { commandToOptionsToKeys: data };
        }
      }),
    );
  });

  should("have a section in the html for every group", async () => {
    // This is to prevent editing errors, where a new command group is added, and we forget to add a
    // corresponding group to the command listing.
    await commandListing.populatePage();
    const groups = Array.from(new Set(allCommands.list.map((c) => c.group))).sort();
    const groupsInPage = Array.from(globalThis.document.querySelectorAll("h2[data-group]"))
      .map((e) => e.dataset.group)
      .sort();
    assert.equal(groups, groupsInPage);
  });

  should("have one entry per command", async () => {
    await commandListing.populatePage();
    const rows = globalThis.document.querySelectorAll(".command");
    assert.equal(allCommands.list.length, rows.length);
  });

  should("filter commands by their text and keys", async () => {
    await commandListing.populatePage();
    const getVisible = () =>
      Array.from(document.querySelectorAll("section:not([hidden]) .command:not([hidden])"))
        .map((el) => el.id);
    commandListing.filterCommands("scroll TOP");
    assert.equal(["scrollToTop"], getVisible());
    commandListing.filterCommands("b");
    assert.isTrue(getVisible().includes("reload"));
    commandListing.filterCommands("nothing like this");
    assert.equal([], getVisible());
    assert.isFalse(document.querySelector("#no-results").hidden);
    commandListing.filterCommands("");
    assert.equal(allCommands.list.length, getVisible().length);
  });

  should("show key mappings for mapped commands", async () => {
    const getKeys = (commandName) => {
      const el = globalThis.document.querySelector(`.command#${commandName}`);
      if (!el) {
        throw new Error(`${commandName} el not found.`);
      }
      const keys = Array.from(el.querySelectorAll(".key")).map((el) => el.textContent);
      return keys;
    };
    await commandListing.populatePage();
    assert.equal(["a", "b"], getKeys("reload"));
    // This command isn't bound in our stubbed test environment:
    assert.equal([], getKeys("scrollDown"));
  });
});
