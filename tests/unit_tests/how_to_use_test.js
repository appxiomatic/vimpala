import * as testHelper from "./test_helper.js";
import { Tutorial } from "../../extension/pages/how_to_use.js";
import { defaultKeyMappings } from "../../extension/background_scripts/commands.js";

context("how to use", () => {
  let tutorial;
  const isDone = (name) =>
    document.querySelector(`[data-step=${name}]`).classList.contains("done");

  setup(async () => {
    await testHelper.jsdomStub("pages/how_to_use.html");
    tutorial = new Tutorial(document);
  });

  should("finish a step once each of its keys was pressed", () => {
    for (const key of ["j", "k", "d"]) {
      tutorial.press(key, 0);
    }
    assert.isFalse(isDone("scroll"));
    tutorial.press("u", 0);
    assert.isTrue(isDone("scroll"));
    assert.equal("1 of 7", document.querySelector("#count").textContent);
  });

  should("tell gg from two separate presses of g", () => {
    tutorial.press("G", 0);
    tutorial.press("g", 0);
    tutorial.press("g", 5000);
    assert.isFalse(isDone("jump"));
    tutorial.press("g", 5100);
    assert.isTrue(isDone("jump"));
  });

  should("finish the step about links only when a link is opened", () => {
    tutorial.press("f", 0);
    assert.isFalse(isDone("link"));
    tutorial.arrive("The waterhole");
    assert.isTrue(isDone("link"));
  });

  should("only teach keys which exist", () => {
    const keys = Array.from(document.querySelectorAll("kbd")).map((el) => el.textContent);
    const unknown = keys.filter((key) =>
      !["esc", "return"].includes(key) && !Object.hasOwn(defaultKeyMappings, key)
    );
    assert.equal([], unknown);
  });
});
