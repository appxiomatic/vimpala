import * as testHelper from "./test_helper.js";
import "./test_chrome_stubs.js";
import * as action from "../../extension/pages/action.js";

context("toolbar popup", () => {
  const url = "https://www.example.com/page";
  const pattern = "https?://www.example.com/*";
  const otherRule = { passKeys: "", pattern: "https?://mail.google.com/*" };

  should("turn a website off and on, keeping the other rules", () => {
    const off = action.setWebsiteRule([otherRule], url, { isEnabled: false, passKeys: "jk" });
    assert.equal([otherRule, { passKeys: "", pattern }], off);
    assert.isFalse(action.getState(off, url).isEnabled);
    assert.isTrue(action.getState(off, "https://example.org/").isEnabled);
    const on = action.setWebsiteRule(off, url, { isEnabled: true, passKeys: "" });
    assert.equal([otherRule], on);
    assert.isTrue(action.getState(on, url).isEnabled);
  });

  should("leave keys to a website", () => {
    const rules = action.setWebsiteRule([], url, { isEnabled: true, passKeys: "jk" });
    assert.equal([{ passKeys: "jk", pattern }], rules);
    const state = action.getState(rules, url);
    assert.isTrue(state.isEnabled);
    assert.equal("jk", state.passKeys);
  });

  should("match IPv6 addresses and ports", () => {
    for (const url of ["http://[::1]:8080/a", "http://localhost:3000/"]) {
      const rules = action.setWebsiteRule([], url, { isEnabled: false });
      assert.isFalse(action.getState(rules, url).isEnabled);
    }
  });

  context("page", () => {
    setup(async () => {
      await testHelper.jsdomStub("pages/action.html");
      await Settings.onLoaded();
    });

    teardown(async () => {
      await Settings.clear();
    });

    should("not offer to change rules which are also for other websites", async () => {
      await Settings.set("exclusionRules", [{ passKeys: "", pattern: "*.example.com/*" }]);
      action.render(url);
      const el = document.querySelector("#enabled");
      assert.isFalse(el.checked);
      assert.isTrue(el.disabled);
      assert.isTrue(document.querySelector("#other-rules").textContent.includes("*.example.com/*"));
    });

    should("show the keys which are left to the website", async () => {
      await Settings.set("exclusionRules", [{ passKeys: "jk", pattern }]);
      action.render(url);
      assert.isTrue(document.querySelector("#enabled").checked);
      assert.isFalse(document.querySelector("#enabled").disabled);
      assert.equal("jk", document.querySelector("#pass-keys").value);
      assert.isTrue(document.querySelector("#other-rules").hidden);
    });
  });
});
