/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

(() => {
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PREF_WELCOME_DONE = "ayascell.welcome.completed";
  const PREF_VERTICAL = "sidebar.verticalTabs";

  const { AyascellTheme, ACCENT_PRESETS } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellTheme.sys.mjs"
  );
  const { AyascellI18n } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellI18n.sys.mjs"
  );
  const { AyascellWorkspaces } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellWorkspaces.sys.mjs"
  );
  const { createColorPicker } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellColorPicker.sys.mjs"
  );
  const { SearchService } = ChromeUtils.importESModule(
    "moz-src:///toolkit/components/search/SearchService.sys.mjs"
  );

  const ICONS = {
    arrowRight: [{ tag: "path", d: "M3.5 8h9M8.8 4.2L12.6 8l-3.8 3.8" }],
    arrowLeft: [{ tag: "path", d: "M12.5 8h-9M7.2 4.2L3.4 8l3.8 3.8" }],
    sun: [
      { tag: "circle", cx: "8", cy: "8", r: "3" },
      { tag: "path", d: "M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1" },
    ],
    moon: [
      { tag: "path", d: "M12.8 9.9A5.4 5.4 0 0 1 6.1 3.2a5.5 5.5 0 1 0 6.7 6.7z" },
    ],
    monitor: [
      { tag: "rect", x: "2", y: "2.5", width: "12", height: "8.2", rx: "1.4" },
      { tag: "path", d: "M5.5 13.5h5M8 10.7v2.8" },
    ],
    apps: [
      { tag: "rect", x: "2.2", y: "2.2", width: "4.6", height: "4.6", rx: "1.2" },
      { tag: "rect", x: "9.2", y: "2.2", width: "4.6", height: "4.6", rx: "1.2" },
      { tag: "rect", x: "2.2", y: "9.2", width: "4.6", height: "4.6", rx: "1.2" },
      { tag: "rect", x: "9.2", y: "9.2", width: "4.6", height: "4.6", rx: "1.2" },
    ],
    layers: [
      { tag: "path", d: "M8 2.4l5.6 3L8 8.4l-5.6-3z" },
      { tag: "path", d: "M2.4 8l5.6 3 5.6-3M2.4 10.8L8 13.8l5.6-3" },
    ],
    shield: [
      { tag: "path", d: "M8 2.2l5 2v3.6c0 3-2.1 5.3-5 6.1-2.9-0.8-5-3.1-5-6.1V4.2z" },
      { tag: "path", d: "M5.9 8.1l1.5 1.5 2.9-3" },
    ],
  };

  const getChromeWin = () => window.browsingContext?.topChromeWindow || null;
  const $ = id => document.getElementById(id);
  const t = (key, vars = null) => AyascellI18n.t(key, vars);

  function h(tag, attrs = {}, text = "") {
    const el = document.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) {
        el.setAttribute(k, String(v));
      }
    }
    if (text) {
      el.textContent = text;
    }
    return el;
  }

  function svg(name) {
    const el = document.createElementNS(SVG_NS, "svg");
    el.setAttribute("viewBox", "0 0 16 16");
    el.setAttribute("class", "wl-svg");
    el.setAttribute("fill", "none");
    el.setAttribute("stroke", "currentColor");
    el.setAttribute("stroke-width", "1.6");
    el.setAttribute("stroke-linecap", "round");
    el.setAttribute("stroke-linejoin", "round");
    for (const spec of ICONS[name] || []) {
      const node = document.createElementNS(SVG_NS, spec.tag);
      for (const [k, v] of Object.entries(spec)) {
        if (k !== "tag") {
          node.setAttribute(k, String(v));
        }
      }
      el.append(node);
    }
    return el;
  }

  function buildWireframe(vertical) {
    const el = document.createElementNS(SVG_NS, "svg");
    el.setAttribute("viewBox", "0 0 140 82");
    const rect = (x, y, w, ht, rx, fill) => {
      const r = document.createElementNS(SVG_NS, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", String(w));
      r.setAttribute("height", String(ht));
      r.setAttribute("rx", String(rx));
      r.setAttribute("fill", fill);
      return r;
    };
    el.append(rect(0, 0, 140, 82, 10, "var(--wl-card)"));
    if (vertical) {
      el.append(
        rect(6, 7, 30, 8, 4, "var(--wl-accent)"),
        rect(6, 19, 30, 7, 3.5, "var(--wl-hover)"),
        rect(6, 30, 30, 7, 3.5, "var(--wl-hover)"),
        rect(42, 7, 92, 8, 4, "var(--wl-surface)"),
        rect(42, 20, 92, 55, 6, "var(--wl-surface)")
      );
    } else {
      el.append(
        rect(6, 6, 32, 8, 4, "var(--wl-accent)"),
        rect(42, 6, 32, 8, 4, "var(--wl-hover)"),
        rect(78, 6, 32, 8, 4, "var(--wl-hover)"),
        rect(22, 18, 96, 8, 4, "var(--wl-surface)"),
        rect(6, 31, 128, 44, 6, "var(--wl-surface)")
      );
    }
    return el;
  }

  let step = 0;
  let pickerOpen = false;
  let colorPickerCtrl = null;
  let pickerDot = null;
  let swatchEls = [];

  function applyTheme() {
    AyascellTheme.applyToDocument(document, null);
  }

  function applyAccentEverywhere(hex) {
    AyascellTheme.setGlobalAccent(hex);
    try {
      const def = AyascellWorkspaces.getById("default");
      if (def) {
        AyascellWorkspaces.update("default", { accentColor: hex });
        const win = getChromeWin();
        if (win?.AyascellWindow) {
          win.AyascellWindow._applyWindowTheme?.();
          win.AyascellWindow.renderWorkspaces?.();
        }
      }
    } catch {}
    syncAccentUI();
  }

  function syncAccentUI() {
    const curAccent = AyascellTheme.getGlobalAccent();
    for (const { el, hex } of swatchEls) {
      el.setAttribute("data-selected", String(curAccent === hex.toUpperCase()));
    }
    if (pickerDot) {
      pickerDot.style.backgroundColor = curAccent;
    }
    if (colorPickerCtrl && !document.activeElement?.classList?.contains("ay-cp-hex")) {
      colorPickerCtrl.setValue(curAccent);
    }
    applyTheme();
  }

  function renderSwatches() {
    const wrap = $("wl-swatches");
    wrap.replaceChildren();
    swatchEls = [];
    const loc = AyascellI18n.getLocale();
    const curAccent = AyascellTheme.getGlobalAccent();
    for (const preset of ACCENT_PRESETS) {
      const sw = h("button", {
        class: "wl-swatch",
        type: "button",
        title: loc === "en" ? preset.en : preset.tr,
        "aria-label": loc === "en" ? preset.en : preset.tr,
        "data-selected": String(curAccent === preset.hex.toUpperCase()),
      });
      sw.style.backgroundColor = preset.hex;
      sw.addEventListener("click", () => applyAccentEverywhere(preset.hex));
      swatchEls.push({ el: sw, hex: preset.hex });
      wrap.append(sw);
    }
    const toggle = h("button", { class: "wl-color-toggle", type: "button" });
    pickerDot = h("span", { class: "wl-color-dot" });
    pickerDot.style.backgroundColor = curAccent;
    toggle.append(pickerDot, h("span", {}, t("customColorLabel")));

    const cpWrap = $("wl-cp-wrap");
    cpWrap.replaceChildren();
    cpWrap.hidden = !pickerOpen;
    colorPickerCtrl = createColorPicker(document, {
      value: curAccent,
      hexLabel: t("hexLabel"),
      onInput: hex => applyAccentEverywhere(hex),
    });
    cpWrap.append(colorPickerCtrl.el);

    toggle.addEventListener("click", () => {
      pickerOpen = !pickerOpen;
      cpWrap.hidden = !pickerOpen;
    });
    wrap.append(toggle);
  }

  function syncModeButtons() {
    const curMode = AyascellTheme.getMode();
    for (const btn of $("wl-mode-seg").querySelectorAll(".wl-seg-btn")) {
      btn.setAttribute("data-active", String(btn.dataset.mode === curMode));
    }
  }

  function syncLayoutButtons() {
    const isVert = Services.prefs.getBoolPref(PREF_VERTICAL, false);
    for (const card of $("wl-layout-grid").querySelectorAll(".wl-layout-card")) {
      const wantVert = card.dataset.layout === "vertical";
      card.setAttribute("data-active", String(wantVert === isVert));
    }
  }

  async function renderEngines() {
    const grid = $("wl-engines");
    grid.replaceChildren();
    try {
      await SearchService.init();
      const engines = (await SearchService.getVisibleEngines()).filter(
        e => e.isGeneralPurposeEngine !== false
      );
      const curDef = await SearchService.getDefault();
      for (const eng of engines) {
        const btn = h("button", {
          class: "wl-engine-btn",
          type: "button",
          "data-active": String(curDef?.id === eng.id),
        });
        try {
          const iconUrl = await eng.getIconURL(20);
          if (iconUrl) {
            const img = h("img", { class: "wl-engine-icon", src: iconUrl, alt: "" });
            img.addEventListener("error", () => img.remove(), { once: true });
            btn.append(img);
          }
        } catch {}
        btn.append(h("span", {}, eng.name));
        btn.addEventListener("click", async () => {
          await SearchService.setDefault(eng, SearchService.CHANGE_REASON.USER);
          for (const node of grid.querySelectorAll(".wl-engine-btn")) {
            node.setAttribute("data-active", String(node === btn));
          }
        });
        grid.append(btn);
      }
    } catch (ex) {
      console.warn("AYASCELL Welcome: SearchService unavailable:", ex);
    }
  }

  function renderFeatures() {
    const list = $("wl-feat-list");
    list.replaceChildren();
    for (const [icon, titleKey, descKey] of [
      ["apps", "welcomeFeatQuickAppsTitle", "welcomeFeatQuickAppsDesc"],
      ["layers", "welcomeFeatWsTitle", "welcomeFeatWsDesc"],
      ["shield", "welcomeFeatPrivacyTitle", "welcomeFeatPrivacyDesc"],
    ]) {
      const card = h("div", { class: "wl-feat-card" });
      const ico = h("div", { class: "wl-feat-icon" });
      ico.append(svg(icon));
      const txt = h("div", { class: "wl-feat-text" });
      txt.append(h("strong", {}, t(titleKey)), h("span", { class: "wl-muted" }, t(descKey)));
      card.append(ico, txt);
      list.append(card);
    }
  }

  function renderDots() {
    const dots = $("wl-dots");
    dots.replaceChildren();
    for (let i = 0; i < 4; i++) {
      dots.append(h("span", { class: "wl-dot", "data-active": String(i === step) }));
    }
  }

  function applyStrings() {
    const loc = AyascellI18n.getLocale();
    document.documentElement.lang = loc;
    document.title = t("welcomeTitle");
    $("wl-lang-tr").setAttribute("data-active", String(loc === "tr"));
    $("wl-lang-en").setAttribute("data-active", String(loc === "en"));

    $("wl-intro-title").textContent = t("welcomeTitle");
    $("wl-intro-sub").textContent = t("welcomeSub");
    $("wl-start-btn").replaceChildren(
      h("span", {}, t("welcomeStart")),
      svg("arrowRight")
    );
    $("wl-skip-btn").textContent = t("welcomeSkip");

    $("wl-look-title").textContent = t("welcomeLookTitle");
    $("wl-look-sub").textContent = t("welcomeLookSub");
    $("wl-lbl-mode").textContent = t("themeLabel");
    $("wl-lbl-accent").textContent = t("accentColorLabel");
    for (const btn of $("wl-mode-seg").querySelectorAll(".wl-seg-btn")) {
      const m = btn.dataset.mode;
      const iconName = m === "light" ? "sun" : m === "dark" ? "moon" : "monitor";
      const labelKey = m === "light" ? "themeLight" : m === "dark" ? "themeDark" : "themeSystem";
      btn.replaceChildren(svg(iconName), h("span", {}, t(labelKey)));
    }

    $("wl-layout-title").textContent = t("welcomeLayoutTitle");
    $("wl-layout-sub").textContent = t("welcomeLayoutSub");
    $("wl-lbl-layout").textContent = t("tabLayoutLabel");
    $("wl-layout-horiz-title").textContent = t("horizontalTabs");
    $("wl-layout-horiz-desc").textContent = t("welcomeLayoutHorizDesc");
    $("wl-layout-vert-title").textContent = t("verticalTabs");
    $("wl-layout-vert-desc").textContent = t("welcomeLayoutVertDesc");
    $("wl-lbl-search").textContent = t("welcomeSearchLabel");

    $("wl-ready-title").textContent = t("welcomeReadyTitle");
    $("wl-ready-sub").textContent = t("welcomeReadySub");
    $("wl-memsaver-label").textContent = t("welcomeMemSaverLabel");
    $("wl-memsaver-desc").textContent = t("welcomeMemSaverDesc");
    $("wl-memsaver-check").checked = Services.prefs.getBoolPref(
      "ayascell.memorySaver.enabled",
      true
    );
    $("wl-starter-label").textContent = t("welcomeStarterWsLabel");
    $("wl-starter-desc").textContent = t("welcomeStarterWsDesc");

    $("wl-back-btn").replaceChildren(svg("arrowLeft"), h("span", {}, t("welcomeBack")));
    $("wl-next-btn").replaceChildren(
      h("span", {}, step === 3 ? t("welcomeFinish") : t("welcomeNext")),
      svg("arrowRight")
    );

    renderSwatches();
    syncModeButtons();
    syncLayoutButtons();
    renderFeatures();
    renderDots();
  }

  function showStep(nextStep) {
    step = Math.max(0, Math.min(3, nextStep));
    for (let i = 0; i < 4; i++) {
      $(`wl-step-${i}`).hidden = i !== step;
    }
    $("wl-footer").hidden = step === 0;
    $("wl-next-btn").replaceChildren(
      h("span", {}, step === 3 ? t("welcomeFinish") : t("welcomeNext")),
      svg("arrowRight")
    );
    renderDots();
    if (step === 2) {
      renderEngines();
    }
  }

  function finishWelcome({ createStarters = false, memorySaver = true } = {}) {
    Services.prefs.setBoolPref("ayascell.memorySaver.enabled", Boolean(memorySaver));
    if (createStarters) {
      try {
        const isEn = AyascellI18n.getLocale() === "en";
        const existing = AyascellWorkspaces.list();
        const extras = [
          {
            name: isEn ? "Work" : "İş",
            icon: "svg:briefcase",
            accentColor: "#3B82F6",
          },
          {
            name: isEn ? "School" : "Okul",
            icon: "svg:graduation",
            accentColor: "#10B981",
          },
        ];
        let added = false;
        for (const spec of extras) {
          const exists = existing.some(
            ws => ws.name.toLowerCase() === spec.name.toLowerCase()
          );
          if (!exists) {
            AyascellWorkspaces.create(spec);
            added = true;
          }
        }
        if (added) {
          getChromeWin()?.AyascellWindow?.renderWorkspaces?.();
        }
      } catch (ex) {
        console.warn("AYASCELL Welcome: starter workspaces error:", ex);
      }
    }
    Services.prefs.setBoolPref(PREF_WELCOME_DONE, true);
    window.location.replace("about:home");
  }

  // Build wireframe SVGs once
  $("wl-wf-horiz").replaceChildren(buildWireframe(false));
  $("wl-wf-vert").replaceChildren(buildWireframe(true));

  // Event bindings
  $("wl-lang-tr").addEventListener("click", () => {
    AyascellI18n.setLocale("tr");
    applyStrings();
  });
  $("wl-lang-en").addEventListener("click", () => {
    AyascellI18n.setLocale("en");
    applyStrings();
  });
  $("wl-start-btn").addEventListener("click", () => showStep(1));
  $("wl-memsaver-check").addEventListener("change", ev => {
    Services.prefs.setBoolPref(
      "ayascell.memorySaver.enabled",
      Boolean(ev.target.checked)
    );
  });
  $("wl-skip-btn").addEventListener("click", () =>
    finishWelcome({
      createStarters: false,
      memorySaver: $("wl-memsaver-check").checked,
    })
  );
  $("wl-back-btn").addEventListener("click", () => showStep(step - 1));
  $("wl-next-btn").addEventListener("click", () => {
    if (step === 3) {
      finishWelcome({
        createStarters: $("wl-starter-check").checked,
        memorySaver: $("wl-memsaver-check").checked,
      });
    } else {
      showStep(step + 1);
    }
  });

  for (const btn of $("wl-mode-seg").querySelectorAll(".wl-seg-btn")) {
    btn.addEventListener("click", () => {
      AyascellTheme.setMode(btn.dataset.mode);
      applyTheme();
      syncModeButtons();
    });
  }

  for (const card of $("wl-layout-grid").querySelectorAll(".wl-layout-card")) {
    card.addEventListener("click", () => {
      const wantVert = card.dataset.layout === "vertical";
      if (Services.prefs.getBoolPref(PREF_VERTICAL, false) !== wantVert) {
        const win = getChromeWin();
        if (win?.SidebarController?.toggleVerticalTabs) {
          win.SidebarController.toggleVerticalTabs();
        } else {
          Services.prefs.setBoolPref(PREF_VERTICAL, wantVert);
        }
      }
      syncLayoutButtons();
    });
  }

  const obs = {
    observe: (_s, topic, data) => {
      if (topic === AyascellTheme.TOPIC) {
        applyTheme();
        syncModeButtons();
        syncAccentUI();
      } else if (data === PREF_VERTICAL) {
        syncLayoutButtons();
      } else if (data === "ayascell.ui.locale") {
        applyStrings();
      }
    },
  };
  Services.obs.addObserver(obs, AyascellTheme.TOPIC);
  Services.prefs.addObserver(PREF_VERTICAL, obs);
  Services.prefs.addObserver("ayascell.ui.locale", obs);
  window.addEventListener("unload", () => {
    Services.obs.removeObserver(obs, AyascellTheme.TOPIC);
    Services.prefs.removeObserver(PREF_VERTICAL, obs);
    Services.prefs.removeObserver("ayascell.ui.locale", obs);
  });

  applyTheme();
  applyStrings();
  showStep(0);
})();
