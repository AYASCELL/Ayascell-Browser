/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

export const ACCENT_PRESETS = [
  { id: "orange", hex: "#FF6B1A", tr: "AYASCELL Turuncu", en: "AYASCELL Orange" },
  { id: "indigo", hex: "#6366F1", tr: "İndigo", en: "Indigo" },
  { id: "cobalt", hex: "#3B82F6", tr: "Kobalt", en: "Cobalt" },
  { id: "sky", hex: "#0EA5E9", tr: "Gökyüzü", en: "Sky" },
  { id: "violet", hex: "#A855F7", tr: "Ametist", en: "Amethyst" },
  { id: "rose", hex: "#F43F5E", tr: "Yakut", en: "Ruby" },
  { id: "coral", hex: "#FB7185", tr: "Mercan", en: "Coral" },
  { id: "emerald", hex: "#10B981", tr: "Zümrüt", en: "Emerald" },
  { id: "teal", hex: "#14B8A6", tr: "Okyanus", en: "Ocean" },
  { id: "amber", hex: "#F59E0B", tr: "Kehribar", en: "Amber" },
  { id: "sand", hex: "#B48358", tr: "Kumtaşı", en: "Sandstone" },
  { id: "graphite", hex: "#7C8698", tr: "Grafit", en: "Graphite" },
];

const DEFAULT_ACCENT = "#FF6B1A";

const BUILTIN_THEMES = {
  system: "default-theme@mozilla.org",
  light: "firefox-compact-light@mozilla.org",
  dark: "firefox-compact-dark@mozilla.org",
};

const SCHEME_OVERRIDE_MAP = {
  dark: 0,
  light: 1,
  system: 2,
};

let themeChain = Promise.resolve();

function getInspectorUtils() {
  try {
    if (typeof InspectorUtils !== "undefined") {
      return InspectorUtils;
    }
  } catch {}
  try {
    return Services.appShell.hiddenDOMWindow?.InspectorUtils || null;
  } catch {
    return null;
  }
}

export const AyascellTheme = {
  PREF_MODE: "ayascell.ui.theme",
  PREF_ACCENT: "ayascell.ui.accentColor",
  PREF_FOLLOW_WS: "ayascell.ui.accentFollowWorkspace",
  PREF_CONTENT_SCHEME: "layout.css.prefers-color-scheme.content-override",
  TOPIC: "ayascell-theme-changed",
  DEFAULT_ACCENT,
  ACCENT_PRESETS,

  sanitizeHex(raw) {
    let s = String(raw || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : DEFAULT_ACCENT;
  },

  toOklch(hex) {
    const clean = this.sanitizeHex(hex);
    try {
      const iu = getInspectorUtils();
      if (iu?.colorTo) {
        const parsed = iu.colorTo(clean, "oklch");
        if (parsed && Array.isArray(parsed.components)) {
          const [lightness, chroma, hue] = parsed.components;
          const safeChroma = Number.isFinite(chroma) ? Math.max(0, chroma) : 0.19;
          const safeHue = Number.isFinite(hue) ? hue : 266;
          return {
            lightness: Number.isFinite(lightness) ? lightness : 0.58,
            chroma: safeChroma,
            hue: safeHue,
            tint: Math.min(1, safeChroma / 0.1),
          };
        }
      }
    } catch {}
    return {
      lightness: 0.69,
      chroma: 0.195,
      hue: 43,
      tint: 1,
    };
  },

  getMode() {
    const val = Services.prefs
      .getStringPref(this.PREF_MODE, "dark")
      .toLowerCase();
    return val === "light" || val === "system" ? val : "dark";
  },

  syncContentColorScheme(mode = this.getMode()) {
    const desired = SCHEME_OVERRIDE_MAP[mode] ?? 0;
    if (Services.prefs.getIntPref(this.PREF_CONTENT_SCHEME, -1) !== desired) {
      Services.prefs.setIntPref(this.PREF_CONTENT_SCHEME, desired);
    }
  },

  syncBuiltinTheme(mode = this.getMode()) {
    const desiredId = BUILTIN_THEMES[mode] || BUILTIN_THEMES.dark;
    const activeId = Services.prefs.getStringPref(
      "extensions.activeThemeID",
      ""
    );
    const isBuiltin =
      !activeId || Object.values(BUILTIN_THEMES).includes(activeId);
    if (!isBuiltin || activeId === desiredId) {
      return themeChain;
    }
    const run = async () => {
      try {
        const { BuiltInThemes } = ChromeUtils.importESModule(
          "resource:///modules/BuiltInThemes.sys.mjs"
        );
        const { AddonManager } = ChromeUtils.importESModule(
          "resource://gre/modules/AddonManager.sys.mjs"
        );
        await BuiltInThemes.ensureBuiltInThemes();
        const themes = await AddonManager.getAddonsByTypes(["theme"]);
        await Promise.allSettled(themes.map(theme => theme.startupPromise));
        const target = themes.find(theme => theme.id === desiredId);
        if (target && !target.isActive) {
          await target.enable();
        }
      } catch (ex) {
        console.warn("AYASCELL: Built-in theme sync failed:", ex);
      }
    };
    themeChain = themeChain.then(run, run);
    return themeChain;
  },

  setMode(mode) {
    const normalized = mode === "light" || mode === "system" ? mode : "dark";
    Services.prefs.setStringPref(this.PREF_MODE, normalized);
    this.syncContentColorScheme(normalized);
    this.syncBuiltinTheme(normalized);
    Services.obs.notifyObservers(null, this.TOPIC, normalized);
    return normalized;
  },

  getGlobalAccent() {
    return this.sanitizeHex(
      Services.prefs.getStringPref(this.PREF_ACCENT, DEFAULT_ACCENT)
    );
  },

  setGlobalAccent(hex) {
    const clean = this.sanitizeHex(hex);
    Services.prefs.setStringPref(this.PREF_ACCENT, clean);
    Services.obs.notifyObservers(null, this.TOPIC, clean);
    return clean;
  },

  getFollowWorkspace() {
    return Services.prefs.getBoolPref(this.PREF_FOLLOW_WS, true);
  },

  setFollowWorkspace(enabled) {
    const flag = Boolean(enabled);
    Services.prefs.setBoolPref(this.PREF_FOLLOW_WS, flag);
    Services.obs.notifyObservers(null, this.TOPIC, String(flag));
    return flag;
  },

  resolveAccent(workspaceColor = null) {
    if (this.getFollowWorkspace() && workspaceColor) {
      return this.sanitizeHex(workspaceColor);
    }
    return this.getGlobalAccent();
  },

  applyToDocument(doc, workspaceColor = null) {
    if (!doc?.documentElement) {
      return;
    }
    const mode = this.getMode();
    const hex = this.resolveAccent(workspaceColor);
    const { hue, chroma, tint } = this.toOklch(hex);
    const root = doc.documentElement;
    root.setAttribute("ayascell-theme", mode);
    root.style.colorScheme =
      mode === "light" ? "light" : mode === "dark" ? "dark" : "light dark";
    root.style.setProperty("--ay-hue", hue.toFixed(1));
    root.style.setProperty("--ay-chroma", chroma.toFixed(3));
    root.style.setProperty("--ay-tint", tint.toFixed(3));
    root.style.setProperty("--ay-accent-hex", hex);
  },
};
