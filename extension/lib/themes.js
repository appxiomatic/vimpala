// The color themes for link hints, the Vomnibar, the HUD and the help dialog. This file isn't part of
// Vimium.
//
// Each theme has a light and a dark palette:
// - bg, surface: the background of panels, and of the fields in them.
// - fg, muted, link: text.
// - selection: the background of the selected row.
// - border: lines between and around panels.
// - hint, hintText: link hints.
// Panels and hints are made of glass, unless the palette is `opaque`. See pages/glass.css.

// deno-fmt-ignore
const themes = {
  default: {
    name: "Default",
    light: { bg: "#f6f6f8", surface: "#ffffff", fg: "#000000", muted: "#66666b", link: "#1a62d6",
      selection: "#cfe0fb", border: "#d0d2d8", hint: "#ffd043", hintText: "#2e2200" },
    dark: { bg: "#1d1d1f", surface: "#292a2d", fg: "#e8eaed", muted: "#9aa0a6", link: "#5ca1f7",
      selection: "#2f4260", border: "#3c3d40", hint: "#46360a", hintText: "#ffd75e" },
  },
  catppuccin: {
    // Latte and Mocha, with only the colors of https://catppuccin.com/palette, in the roles which its style
    // guide gives them: Base, Mantle, Text, Subtext 0, Blue, Surface 0 or 1, and Mauve.
    name: "Catppuccin",
    light: { bg: "#eff1f5", surface: "#e6e9ef", fg: "#4c4f69", muted: "#6c6f85", link: "#1e66f5",
      selection: "#ccd0da", border: "#bcc0cc", hint: "#8839ef", hintText: "#eff1f5" },
    dark: { bg: "#1e1e2e", surface: "#181825", fg: "#cdd6f4", muted: "#a6adc8", link: "#89b4fa",
      selection: "#45475a", border: "#45475a", hint: "#cba6f7", hintText: "#11111b" },
  },
  sakura: {
    name: "Sakura", // Our own: cherry blossoms, by day and by night.
    light: { bg: "#fff1f6", surface: "#ffffff", fg: "#4a2338", muted: "#865069", link: "#c2276f",
      selection: "#ffd3e3", border: "#f7c6d9", hint: "#d42a76", hintText: "#ffffff" },
    dark: { bg: "#2a1722", surface: "#3a2130", fg: "#ffe6ef", muted: "#d3a2b8", link: "#ff9cc6",
      selection: "#5a3049", border: "#5a3049", hint: "#ffb0d0", hintText: "#3d1128" },
  },
  github: {
    name: "GitHub",
    light: { bg: "#ffffff", surface: "#f6f8fa", fg: "#1f2328", muted: "#59636e", link: "#0969da",
      selection: "#ddf4ff", border: "#d1d9e0", hint: "#0969da", hintText: "#ffffff" },
    dark: { bg: "#0d1117", surface: "#151b23", fg: "#f0f6fc", muted: "#9198a1", link: "#4493f8",
      selection: "#1c2f4a", border: "#3d444d", hint: "#58a6ff", hintText: "#0d1117" },
  },
  gruvbox: {
    name: "Gruvbox",
    light: { bg: "#fbf1c7", surface: "#f2e5bc", fg: "#3c3836", muted: "#7c6f64", link: "#076678",
      selection: "#ebdbb2", border: "#d5c4a1", hint: "#af3a03", hintText: "#fbf1c7" },
    dark: { bg: "#282828", surface: "#3c3836", fg: "#ebdbb2", muted: "#a89984", link: "#83a598",
      selection: "#504945", border: "#504945", hint: "#fabd2f", hintText: "#282828" },
  },
  nord: {
    name: "Nord",
    light: { bg: "#eceff4", surface: "#ffffff", fg: "#2e3440", muted: "#4c566a", link: "#4a6a94",
      selection: "#d8dee9", border: "#d8dee9", hint: "#4a6a94", hintText: "#ffffff" },
    dark: { bg: "#2e3440", surface: "#3b4252", fg: "#eceff4", muted: "#aeb7c8", link: "#88c0d0",
      selection: "#434c5e", border: "#4c566a", hint: "#88c0d0", hintText: "#2e3440" },
  },
  rosePine: {
    name: "Rosé Pine", // Dawn and Main.
    light: { bg: "#faf4ed", surface: "#fffaf3", fg: "#575279", muted: "#736f8d", link: "#286983",
      selection: "#dfdad9", border: "#dfdad9", hint: "#286983", hintText: "#faf4ed" },
    dark: { bg: "#191724", surface: "#26233a", fg: "#e0def4", muted: "#908caa", link: "#9ccfd8",
      selection: "#403d52", border: "#403d52", hint: "#ebbcba", hintText: "#191724" },
  },
  solarized: {
    name: "Solarized",
    light: { bg: "#fdf6e3", surface: "#eee8d5", fg: "#073642", muted: "#657b83", link: "#2075b0",
      selection: "#e4dcc3", border: "#ddd6c1", hint: "#b58900", hintText: "#002b36" },
    dark: { bg: "#002b36", surface: "#073642", fg: "#eee8d5", muted: "#93a1a1", link: "#4aa5e0",
      selection: "#0d4a59", border: "#0d4a59", hint: "#2aa198", hintText: "#002b36" },
  },
  tokyoNight: {
    name: "Tokyo Night", // Day and Night.
    light: { bg: "#e1e2e7", surface: "#f0f1f5", fg: "#343b58", muted: "#565f89", link: "#2959aa",
      selection: "#c4c8da", border: "#c4c8da", hint: "#2959aa", hintText: "#ffffff" },
    dark: { bg: "#1a1b26", surface: "#24283b", fg: "#c0caf5", muted: "#9aa5ce", link: "#7aa2f7",
      selection: "#283457", border: "#3b4261", hint: "#ff9e64", hintText: "#1a1b26" },
  },
  highContrast: {
    name: "High Contrast",
    light: { bg: "#ffffff", surface: "#ffffff", fg: "#000000", muted: "#333333", link: "#0000cc",
      selection: "#ffe500", border: "#000000", hint: "#000000", hintText: "#ffffff",
      opaque: true },
    dark: { bg: "#000000", surface: "#000000", fg: "#ffffff", muted: "#d0d0d0", link: "#7cc4ff",
      selection: "#00458a", border: "#ffffff", hint: "#ffe500", hintText: "#000000",
      opaque: true },
  },
};

const hintSizes = {
  small: { fontSize: "10px", padding: "1px 4px" },
  medium: { fontSize: "12px", padding: "1px 5px" },
  large: { fontSize: "16px", padding: "2px 7px" },
};

const isColor = (value) => /^#[0-9a-f]{6}$/i.test(value);

// How much of a panel's own color is mixed into what's behind it.
const glassOpacity = 0.82;
// The same for hints, which are small, so they have to stand out.
const hintOpacity = 0.88;
// What's behind a panel is also dimmed in dark ones, and lightened in light ones. Otherwise the text would
// be illegible in dark panels over white pages, and in light panels over black pages.
const glassLevels = {
  light: { contrast: 0.5, brightness: 1.5 },
  dark: { contrast: 1, brightness: 0.35 },
};

// Whether a color is closer to white than to black.
function isLight(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 128;
}

const mixWithPage = (color, opacity) =>
  `color-mix(in srgb, ${color} ${Math.round(opacity * 100)}%, transparent)`;

// What's behind the glass which has light text, or dark text, on it.
const glassFilter = (blur, hasLightText) => {
  const { contrast, brightness } = hasLightText ? glassLevels.dark : glassLevels.light;
  return `blur(${blur}px) saturate(200%) contrast(${contrast}) brightness(${brightness})`;
};

// The light on the upper half of a hint, as on a drop of colored glass. It's fainter under light text.
function hintFill(p, color = p.hint) {
  if (p.opaque) {
    return p.hint;
  }
  const [top, middle] = isLight(p.hintText) ? [0.3, 0.06] : [0.6, 0.12];
  return `linear-gradient(rgba(255, 255, 255, ${top}), rgba(255, 255, 255, ${middle}) 48%, ` +
    `transparent 52%, rgba(255, 255, 255, ${middle})) ${color}`;
}

// The user's own CSS comes after these rules. Those which are based on Vimium's defaults have the same
// selectors, so keep these as they are, for the user's to win.
function hintRules(p, size) {
  const isGlass = !p.opaque;
  const rim = isGlass
    ? `inset 0 0 0 0.5px rgba(255, 255, 255, 0.45), inset 0 1px 0.5px rgba(255, 255, 255, 0.55), ` +
      `0 0 0 0.5px rgba(0, 0, 0, 0.3), 0 2px 6px rgba(0, 0, 0, 0.28)`
    : `0 0 0 1px ${p.hintText}`;
  return `\
div > .vimiumHintMarker {
  background: ${hintFill(p, mixWithPage(p.hint, hintOpacity))};
  backdrop-filter: ${isGlass ? glassFilter(6, isLight(p.hintText)) : "none"};
  border: none;
  border-radius: 1em;
  box-shadow: ${rim};
  font-size: ${size.fontSize};
  line-height: 1.25;
  padding: ${size.padding};
}
div > .vimiumHintMarker span {
  color: ${p.hintText};
  font-family: system-ui, sans-serif;
  font-weight: bold;
  font-size: ${size.fontSize};
  line-height: 1.25;
  text-shadow: none;
}
div > .vimiumHintMarker > .matchingCharacter {
  color: color-mix(in srgb, ${p.hintText} 50%, ${p.hint});
}
div > .vimiumActiveHintMarker {
  outline: 2px solid ${p.hint};
  outline-offset: 1px;
}
div > .vimiumActiveHintMarker span {
  color: ${p.hintText} !important;
}
/* Blurring what's behind each of very many hints would be slow. */
#vimium-hint-marker-container:has(> :nth-child(150)) > .vimiumHintMarker {
  backdrop-filter: none;
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  div > .vimiumHintMarker {
    background: ${p.hint};
    backdrop-filter: none;
  }
}
`;
}

// The variables which our pages' stylesheets use. Returns an object from a name to a CSS value.
function getVariables(p, isDark) {
  return {
    "--theme-bg": p.bg,
    "--theme-surface": p.surface,
    "--theme-fg": p.fg,
    "--theme-muted": p.muted,
    "--theme-link": p.link,
    "--theme-selection": p.selection,
    "--theme-border": p.border,
    "--theme-hint": p.hint,
    "--theme-hint-fill": hintFill(p),
    "--theme-hint-text": p.hintText,
    "--glass-fill": p.opaque ? p.bg : mixWithPage(p.bg, glassOpacity),
    "--glass-thick-fill": p.opaque ? p.bg : mixWithPage(p.bg, 0.88),
    "--glass-filter": p.opaque ? "none" : glassFilter(30, isDark),
    "--glass-rim": p.opaque ? p.border : `rgba(255, 255, 255, ${isDark ? 0.35 : 0.9})`,
    // The names in Vimium, which the user's CSS can use.
    "--vimium-background-color": p.bg,
    "--vimium-background-text-color": p.fg,
    "--vimium-foreground-color": p.surface,
    "--vimium-foreground-text-color": p.fg,
    "--vimium-link-color": p.link,
  };
}

function variableRules(p, isDark) {
  const lines = Object.entries(getVariables(p, isDark)).map(([k, v]) => `  ${k}: ${v};\n`);
  return `:root {\n${lines.join("")}}\n`;
}

// Applies `rules`, a function of a palette, in the appearance which the user has chosen.
function forAppearance(appearance, theme, rules) {
  if (appearance == "light" || appearance == "dark") {
    return rules(theme[appearance], appearance == "dark");
  }
  return rules(theme.light, false) +
    `@media (prefers-color-scheme: dark) {\n${rules(theme.dark, true)}}\n`;
}

// In WebKit, the stylesheets in the manifest win over scripting.insertCSS if their selectors are equally
// specific. So that vimium.css doesn't win over the theme and the user's CSS, this makes selectors for
// hints more specific, by repeating their classes.
function winOverVimiumCss(css) {
  return css.replace(
    /\.(vimiumHintMarker|vimiumActiveHintMarker|matchingCharacter)(?![\w-])/g,
    "$&$&",
  );
}

const Themes = {
  themes,

  // An unknown theme can come from a backup made by a later version.
  get(name) {
    return Object.hasOwn(themes, name) ? themes[name] : themes.default;
  },

  // Returns the theme with the user's own hint colors, if they've chosen any.
  fromSettings(settings) {
    const theme = this.get(settings.theme);
    const { customHintColors, hintBackgroundColor: hint, hintTextColor: hintText } = settings;
    if (!customHintColors || !isColor(hint) || !isColor(hintText)) {
      return theme;
    }
    const customize = (palette) => {
      const names = ["bg", "surface", "fg", "muted", "link", "selection", "border", "opaque"];
      const kept = Object.fromEntries(names.map((name) => [name, palette[name]]));
      return { ...kept, hint, hintText };
    };
    return { name: theme.name, light: customize(theme.light), dark: customize(theme.dark) };
  },

  // The CSS for web pages: the link hints, followed by the user's own CSS.
  pageCss(settings) {
    const size = Object.hasOwn(hintSizes, settings.hintSize)
      ? hintSizes[settings.hintSize]
      : hintSizes.medium;
    const theme = this.fromSettings(settings);
    const css = forAppearance(settings.appearance, theme, (p) => hintRules(p, size));
    return winOverVimiumCss(css + settings.userDefinedLinkHintCss);
  },

  getVariables,
  glassOpacity,
  hintOpacity,
  isLight,
  glassLevels,

  // Only the variables, for pages which look the same in every theme but show some of its colors.
  variablesCss(settings) {
    return forAppearance(settings.appearance, this.fromSettings(settings), variableRules);
  },

  // The CSS for the Vomnibar, the HUD and the help dialog: the variables for their stylesheets, followed by
  // the hints and the user's CSS.
  uiCss(settings) {
    return this.variablesCss(settings) + this.pageCss(settings);
  },
};

globalThis.Themes = Themes;
