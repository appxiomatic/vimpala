import * as testHelper from "./test_helper.js";
import "./test_chrome_stubs.js";
import "../../extension/background_scripts/completion/completers.js";
import * as allCommands from "../../extension/background_scripts/all_commands.js";
import * as helpDialogPage from "../../extension/pages/help_dialog_page.js";

context("help dialog", () => {
  setup(async () => {
    await testHelper.jsdomStub("pages/help_dialog_page.html");
    await Settings.onLoaded();
    const sessionGet = (key) => {
      if (key == "commandToOptionsToKeys") {
        const data = {
          "reload": {
            "": ["a"],
            "hard": ["b"],
          },
        };
        return { commandToOptionsToKeys: data };
      }
    };
    stub(chrome.storage.session, "get", testHelper.withPromise(sessionGet));
  });

  should("getRowsForDialog includes one row per command-options pair", () => {
    const config = {
      "reload": {
        "": ["a"],
        "hard": ["b", "c"],
      },
    };
    const result = helpDialogPage.Page.getRowsForDialog(config);
    const rows = result["navigation"]
      .filter((row) => row[0].name == "reload");
    assert.equal(2, rows.length);
    assert.equal(["reload", "", ["a"]], [rows[0][0].name, rows[0][1], rows[0][2]]);
    assert.equal(["reload", "hard", ["b", "c"]], [rows[1][0].name, rows[1][1], rows[1][2]]);
  });

  should("show keys with the symbols of macOS", () => {
    const { formatKey } = helpDialogPage;
    assert.equal(["gg", "\u2303 e", "\u2325 P", "\u2303\u2325 x", "space", "<"], [
      "gg",
      "<c-e>",
      "<a-P>",
      "<c-a-x>",
      "<space>",
      "<",
    ].map(formatKey));
  });

  should("have a section in the help dialog for every group", async () => {
    // This test is to prevent code editing errors, where a command is added but doesn't have a
    // corresponding group in the help dialog.
    helpDialogPage.Page.init();
    await helpDialogPage.Page.show();
    const groups = Array.from(new Set(allCommands.list.map((c) => c.group))).sort();
    const groupsInDialog = Array.from(
      helpDialogPage.Page.dialogElement.querySelectorAll("div[data-group]"),
    )
      .map((e) => e.dataset.group)
      .sort();
    assert.equal(groups, groupsInDialog);
  });
});
