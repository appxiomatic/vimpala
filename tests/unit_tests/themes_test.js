import "./test_helper.js";
import "../../extension/lib/settings.js";
import "../../extension/lib/themes.js";

function luminance(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

context("themes", () => {
  const settings = (changes) => ({ ...Settings.defaultOptions, ...changes });

  should("be legible", () => {
    const pairs = [
      ["hintText", "hint", 4.5],
      ["fg", "bg", 4.5],
      ["fg", "surface", 4.5],
      ["fg", "selection", 4.5],
      ["link", "bg", 3],
      ["link", "selection", 3],
      ["muted", "bg", 3],
    ];
    const failures = [];
    for (const [key, theme] of Object.entries(Themes.themes)) {
      for (const appearance of ["light", "dark"]) {
        const palette = theme[appearance];
        for (const [text, background, minimum] of pairs) {
          const ratio = contrast(palette[text], palette[background]);
          if (ratio < minimum) {
            failures.push(`${key} ${appearance}: ${text} on ${background} is ${ratio.toFixed(2)}`);
          }
        }
      }
    }
    assert.equal([], failures);
  });

  should("be legible on glass, over any page", () => {
    const mix = (color, background, opacity) =>
      "#" + [1, 3, 5].map((i) => {
        const [a, b] = [color, background].map((c) => parseInt(c.slice(i, i + 2), 16));
        return Math.round(a * opacity + b * (1 - opacity)).toString(16).padStart(2, "0");
      }).join("");
    const failures = [];
    for (const [key, theme] of Object.entries(Themes.themes)) {
      for (const appearance of ["light", "dark"]) {
        const p = theme[appearance];
        // The darkest and the brightest page there can be behind the glass.
        const { contrast: c, brightness } = Themes.glassLevels[appearance];
        const levels = [0.5 - c / 2, 0.5 + c / 2].map((level) => Math.min(1, level * brightness));
        for (const page of levels.map((level) => mix("#ffffff", "#000000", level))) {
          const panel = p.opaque ? p.bg : mix(p.bg, page, Themes.glassOpacity);
          for (const [text, minimum] of [["fg", 4.5], ["muted", 3], ["link", 3]]) {
            const ratio = contrast(p[text], panel);
            if (ratio < minimum) {
              failures.push(`${key} ${appearance}: ${text} over ${page} is ${ratio.toFixed(2)}`);
            }
          }
        }
        const filter = Themes.glassLevels[Themes.isLight(p.hintText) ? "dark" : "light"];
        for (const level of [0.5 - filter.contrast / 2, 0.5 + filter.contrast / 2]) {
          const page = mix("#ffffff", "#000000", Math.min(1, level * filter.brightness));
          const ratio = contrast(p.hintText, p.opaque ? p.hint : mix(p.hint, page, Themes.hintOpacity));
          if (ratio < 4) {
            failures.push(`${key} ${appearance}: hint over ${page} is ${ratio.toFixed(2)}`);
          }
        }
      }
    }
    assert.equal([], failures);
  });

  should("have different hints in light and dark", () => {
    for (const theme of Object.values(Themes.themes)) {
      assert.isFalse(theme.light.hint == theme.dark.hint);
    }
  });

  should("follow the system's appearance, unless one is chosen", () => {
    const { light, dark } = Themes.themes.nord;
    const auto = Themes.uiCss(settings({ theme: "nord" }));
    assert.isTrue(auto.includes("prefers-color-scheme"));
    assert.isTrue(auto.includes(light.bg) && auto.includes(dark.bg));
    const forced = Themes.uiCss(settings({ theme: "nord", appearance: "dark" }));
    assert.isFalse(forced.includes("prefers-color-scheme"));
    assert.isTrue(forced.includes(dark.bg) && !forced.includes(light.surface));
  });

  should("use the user's hint colors, if they're valid", () => {
    const custom = { customHintColors: true, hintTextColor: "#ffffff" };
    const valid = Themes.pageCss(settings({ ...custom, hintBackgroundColor: "#123456" }));
    assert.isTrue(valid.includes("#123456"));
    const invalid = Themes.pageCss(settings({ ...custom, hintBackgroundColor: "red; } * {" }));
    assert.isFalse(invalid.includes("red;"));
  });

  should("make the selectors for hints win over vimium.css", () => {
    const userDefinedLinkHintCss = "div > .vimiumHintMarker span {} .vimiumHintMarkerElse {}";
    const css = Themes.pageCss(settings({ userDefinedLinkHintCss }));
    assert.isTrue(
      css.endsWith("div > .vimiumHintMarker.vimiumHintMarker span {} .vimiumHintMarkerElse {}"),
    );
  });

  should("put the user's CSS last, and fall back to the default theme", () => {
    const css = Themes.pageCss(settings({ theme: "unknown", userDefinedLinkHintCss: "/* mine */" }));
    assert.isTrue(css.includes(Themes.themes.default.light.hint));
    assert.isTrue(css.endsWith("/* mine */"));
  });
});
