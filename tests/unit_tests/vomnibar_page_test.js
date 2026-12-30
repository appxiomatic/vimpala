import * as testHelper from "./test_helper.js";
import "./test_chrome_stubs.js";
import * as completers from "../../extension/background_scripts/completion/completers.js";
import * as vomnibarPage from "../../extension/pages/vomnibar_page.js";
import * as userSearchEngines from "../../extension/background_scripts/user_search_engines.js";
import * as commands from "../../extension/background_scripts/commands.js";
import * as completersTest from "./completion/completers_test.js";

function newKeyEvent(properties) {
  return Object.assign(
    {
      type: "keydown",
      key: "a",
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      metaKey: false,
      stopImmediatePropagation: function () {},
      preventDefault: function () {},
    },
    properties,
  );
}

context("vomnibar page", () => {
  let ui;
  setup(async () => {
    await testHelper.jsdomStub("pages/vomnibar_page.html");
    stub(
      chrome.runtime,
      "sendMessage",
      testHelper.withPromise((message) => {
        if (message.handler == "filterCompletions") {
          return [];
        }
      }),
    );
    vomnibarPage.reset();
    await vomnibarPage.activate();
    ui = vomnibarPage.ui;
  });

  should("explain what to type while there's nothing to choose", async () => {
    const guide = () => document.querySelector("#guide").textContent;
    assert.isTrue(guide().includes("Type an address"));
    ui.setQuery("impala");
    await ui.update();
    assert.isTrue(guide().includes("to search for this"));
    ui.setCompleterName("tabs");
    ui.setQuery("impala");
    await ui.update();
    assert.isTrue(guide().includes("No open tabs match"));
  });

  should("hide when escape is pressed", async () => {
    ui.setQuery("www.example.com");
    // Here we assert that the dialog has been reset when esc is pressed, which happens as part of
    // hiding the dialog. It would be better to check more directly that the dialog was hidden, but
    // jacking into the channels for this are not worthwhile for this test.
    await ui.onKeyEvent(newKeyEvent({ key: "Escape" }));
    assert.equal("", ui.input.value);
  });

  should("edit a completion's URL when ctrl-enter is pressed", async () => {
    stub(
      chrome.runtime,
      "sendMessage",
      testHelper.withPromise((message) => {
        if (message.handler == "filterCompletions") {
          const s = new completers.Suggestion({ url: "http://hello.com" });
          return [s];
        }
      }),
    );
    await ui.update();
    await ui.onKeyEvent(newKeyEvent({ type: "keydown", key: "up" }));
    // TODO(philc): Why does this need to be lowercase enter?
    await ui.onKeyEvent(newKeyEvent({ type: "keypress", ctrlKey: true, key: "enter" }));
    assert.equal("http://hello.com", ui.input.value);
  });

  should("open a URL-like query when enter is pressed", async () => {
    ui.setQuery("www.example.com");
    let handler = null;
    let url = null;
    stub(
      chrome.runtime,
      "sendMessage",
      testHelper.withPromise((message) => {
        handler = message.handler;
        url = message.url;
      }),
    );
    await ui.onKeyEvent(newKeyEvent({ type: "keypress", key: "Enter" }));
    ui.onHidden();
    assert.equal("openUrlInCurrentTab", handler);
    assert.equal("www.example.com", url);
  });

  should("search for a non-URL query when enter is pressed", async () => {
    ui.setQuery("example");
    let handler = null;
    let query = null;
    stub(
      chrome.runtime,
      "sendMessage",
      testHelper.withPromise((message) => {
        handler = message.handler;
        query = message.query;
      }),
    );
    await ui.onKeyEvent(newKeyEvent({ type: "keypress", key: "Enter" }));
    ui.onHidden();
    assert.equal("launchSearchQuery", handler);
    assert.equal("example", query);
  });

  should("put text typed into the page before text typed into the input", async () => {
    await vomnibarPage.activate({ typedText: "qu" });
    ui.input.value += "fox";
    await ui.insertTextTypedInPage("ick");
    await ui.insertTextTypedInPage(" ");
    assert.equal("quick fox", ui.input.value);
  });

  should("recognize a search engine's keyword in text typed into the page", async () => {
    await vomnibarPage.activate();
    userSearchEngines.set("e: https://www.example.com/search?q=%s Example");
    for (const key of "e hello") {
      await ui.insertTextTypedInPage(key);
    }
    assert.equal("e", ui.activeUserSearchEngine.keyword);
    assert.equal("hello", ui.input.value);
  });

  should("accept input only once its initial text is set", async () => {
    let value = null;
    await vomnibarPage.activate({ query: "a", typedText: "b" }, () => value = ui.input.value);
    assert.equal("ab", value);
  });

  // This test covers #4396.
  should("not treat javascript keywords as user-defined search engines", () => {
    ui.setQuery("constructor "); // "constructor" is a built-in JS property
    ui.onInput();
    // The query should not be treated as a user search engine.
    assert.equal("constructor ", ui.input.value);
  });

  should("use custom search engine when enter is pressed before completions arrive", async () => {
    userSearchEngines.set("e: https://www.example.com/search?q=%s Example");

    let capturedUrl = null;
    stub(
      chrome.runtime,
      "sendMessage",
      testHelper.withPromise((message) => {
        // Return a never-resolving promise for filterCompletions to simulate the race condition
        // where the user hits Enter before the background page responds with completions.
        if (message.handler === "filterCompletions") {
          return new Promise(() => {});
        }
        if (message.handler === "openUrlInCurrentTab") {
          capturedUrl = message.url;
        }
      }),
    );

    ui.setQuery("e hello");
    ui.onInput();
    // completions is empty because the filterCompletions stub, above, is unresolved.
    assert.equal(0, ui.completions.length);

    await ui.onKeyEvent(newKeyEvent({ type: "keypress", key: "Enter" }));
    ui.onHidden();

    assert.equal("https://www.example.com/search?q=hello", capturedUrl);
  });

  should("create command suggestions with correct HTML for key bindings", async () => {
    await commands.Commands.loadKeyMappings("");
    const multiCompleter = new completers.Multi([new completers.Command()]);
    const suggestions = await completersTest.filterCompleter(multiCompleter, [
      "go",
      "tab",
      "right",
    ]);
    stub(chrome.runtime, "sendMessage", testHelper.withPromise(() => suggestions));
    await ui.updateCompletions();
    assert.equal(1, ui.completionList.childNodes.length);
    const keys = Array.from(ui.completionList.querySelectorAll(".key")).map((x) => x.textContent);
    assert.equal(["K", "gt"], keys);
  });
});
