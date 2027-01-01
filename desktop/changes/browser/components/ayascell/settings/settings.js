/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

(() => {
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const PREF_VERTICAL = "sidebar.verticalTabs";
  const PREF_LOCALE = "ayascell.ui.locale";
  const PREF_NT_BG = "ayascell.newtab.bg";
  const PREF_NT_BG_IMAGE = "ayascell.newtab.bg.image";
  const PREF_NT_SHOW_CLOCK = "ayascell.newtab.showClock";
  const PREF_NT_CLOCK_STYLE = "ayascell.newtab.clockStyle";
  const PREF_NT_CLOCK_FORMAT = "ayascell.newtab.clockFormat";
  const PREF_NT_SHOW_GREETING = "ayascell.newtab.showGreeting";
  const PREF_NT_SHOW_QUICKBAR = "ayascell.newtab.showQuickBar";
  const PREF_MEM_SAVER = "ayascell.memorySaver.enabled";
  const PREF_MEM_TIMEOUT = "ayascell.memorySaver.timeoutMin";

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
  const { AyascellAppImageUpdate } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellAppImageUpdate.sys.mjs"
  );

  const AYASCELL_DISCUSSIONS_URL =
    "https://github.com/AYASCELL/ayas-discussions/discussions";
  const AYASCELL_FORUM_URL =
    "https://github.com/AYASCELL/ayas-discussions/discussions/categories/show-and-tell";

  const getChromeWin = () => window.browsingContext?.topChromeWindow || null;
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

  function activeWsColor() {
    const win = getChromeWin();
    const id =
      win?.AyascellWindow?._activeWorkspaceId || AyascellWorkspaces.getActiveId();
    return AyascellWorkspaces.getById(id)?.accentColor || null;
  }

  function applyTheme() {
    AyascellTheme.applyToDocument(document, activeWsColor());
  }

  function makeToggle(labelText, descText, checked, onChange) {
    const row = h("label", { class: "ay-pref-row" });
    const info = h("div", { class: "ay-pref-row-info" });
    info.append(h("span", {}, labelText));
    if (descText) {
      info.append(h("span", { class: "ay-pref-row-desc" }, descText));
    }
    const input = h("input", { type: "checkbox" });
    input.checked = Boolean(checked);
    input.addEventListener("change", () => onChange(input.checked));
    row.append(info, input);
    return row;
  }

  let appearanceSection = null;
  let homeSection = null;
  let performanceSection = null;
  let privacySection = null;
  let activeCategory = "";
  let pickerOpen = false;
  let colorPickerCtrl = null;
  let pickerDot = null;
  let swatchEls = [];
  let followCheckbox = null;
  let appImageSection = null;
  let appImageHooked = false;
  let appImageListener = null;

  function syncAccentControls() {
    if (!appearanceSection) {
      return;
    }
    const curAccent = AyascellTheme.getGlobalAccent();
    const followWs = AyascellTheme.getFollowWorkspace();
    for (const { el, hex } of swatchEls) {
      el.setAttribute(
        "data-selected",
        String(!followWs && curAccent === hex.toUpperCase())
      );
    }
    if (pickerDot) {
      pickerDot.style.backgroundColor = curAccent;
    }
    if (followCheckbox) {
      followCheckbox.checked = followWs;
    }
    if (colorPickerCtrl && !document.activeElement?.classList?.contains("ay-cp-hex")) {
      colorPickerCtrl.setValue(curAccent);
    }
  }

  function renderAppearance() {
    if (!appearanceSection) {
      return;
    }
    appearanceSection.replaceChildren();
    const loc = AyascellI18n.getLocale();

    const head = h("div", { class: "ay-pref-head" });
    head.append(
      h("h2", { class: "ay-pref-title" }, t("ayascellAppearanceTitle")),
      h("p", { class: "ay-pref-desc" }, t("ayascellAppearanceDesc"))
    );
    appearanceSection.append(head);

    // Theme mode (System / Light / Dark)
    const modeBlock = h("div", { class: "ay-pref-block" });
    modeBlock.append(h("span", { class: "ay-pref-label" }, t("themeLabel")));
    const modeSeg = h("div", { class: "ay-pref-seg" });
    const curMode = AyascellTheme.getMode();
    for (const [mode, labelKey] of [
      ["system", "themeSystem"],
      ["light", "themeLight"],
      ["dark", "themeDark"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(curMode === mode),
        },
        t(labelKey)
      );
      btn.addEventListener("click", () => {
        AyascellTheme.setMode(mode);
        applyTheme();
        renderAppearance();
      });
      modeSeg.append(btn);
    }
    modeBlock.append(modeSeg);
    appearanceSection.append(modeBlock);

    // Accent palette swatches + inline modern color picker (NO Win32 dialog)
    const accentBlock = h("div", { class: "ay-pref-block" });
    accentBlock.append(h("span", { class: "ay-pref-label" }, t("accentColorLabel")));
    const swatches = h("div", { class: "ay-pref-swatches" });
    const curAccent = AyascellTheme.getGlobalAccent();
    const followWs = AyascellTheme.getFollowWorkspace();
    swatchEls = [];
    for (const preset of ACCENT_PRESETS) {
      const sw = h("button", {
        class: "ay-pref-swatch",
        type: "button",
        title: loc === "en" ? preset.en : preset.tr,
        "aria-label": loc === "en" ? preset.en : preset.tr,
        "data-selected": String(
          !followWs && curAccent === preset.hex.toUpperCase()
        ),
      });
      sw.style.backgroundColor = preset.hex;
      sw.addEventListener("click", () => {
        if (AyascellTheme.getFollowWorkspace()) {
          AyascellTheme.setFollowWorkspace(false);
        }
        AyascellTheme.setGlobalAccent(preset.hex);
      });
      swatchEls.push({ el: sw, hex: preset.hex });
      swatches.append(sw);
    }

    const toggleBtn = h("button", {
      class: "ay-pref-color-toggle",
      type: "button",
      title: t("customColorToggle"),
    });
    pickerDot = h("span", { class: "ay-pref-color-dot" });
    pickerDot.style.backgroundColor = curAccent;
    toggleBtn.append(pickerDot, h("span", {}, t("customColorLabel")));

    const cpWrap = h("div", { class: "ay-pref-cp-wrap" });
    cpWrap.hidden = !pickerOpen;
    colorPickerCtrl = createColorPicker(document, {
      value: curAccent,
      hexLabel: t("hexLabel"),
      onInput: hex => {
        if (AyascellTheme.getFollowWorkspace()) {
          AyascellTheme.setFollowWorkspace(false);
        }
        AyascellTheme.setGlobalAccent(hex);
      },
    });
    cpWrap.append(colorPickerCtrl.el);

    toggleBtn.addEventListener("click", () => {
      pickerOpen = !pickerOpen;
      cpWrap.hidden = !pickerOpen;
    });
    swatches.append(toggleBtn);
    accentBlock.append(swatches, cpWrap);
    appearanceSection.append(accentBlock);

    // Follow active workspace toggle
    const followRow = makeToggle(
      t("followWsColorLabel"),
      t("followWsColorDesc"),
      followWs,
      val => AyascellTheme.setFollowWorkspace(val)
    );
    followCheckbox = followRow.querySelector("input");
    appearanceSection.append(followRow);

    // Tab layout
    const layoutBlock = h("div", { class: "ay-pref-block" });
    layoutBlock.append(h("span", { class: "ay-pref-label" }, t("tabLayoutLabel")));
    const layoutSeg = h("div", { class: "ay-pref-seg ay-pref-seg-2" });
    const isVert = Services.prefs.getBoolPref(PREF_VERTICAL, false);
    for (const [wantVert, labelKey] of [
      [false, "horizontalTabs"],
      [true, "verticalTabs"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(isVert === wantVert),
        },
        t(labelKey)
      );
      btn.addEventListener("click", () => {
        if (Services.prefs.getBoolPref(PREF_VERTICAL, false) === wantVert) {
          return;
        }
        const win = getChromeWin();
        if (win?.SidebarController?.toggleVerticalTabs) {
          win.SidebarController.toggleVerticalTabs();
        } else {
          Services.prefs.setBoolPref(PREF_VERTICAL, wantVert);
        }
      });
      layoutSeg.append(btn);
    }
    layoutBlock.append(layoutSeg);
    appearanceSection.append(layoutBlock);

    // UI Language
    const langBlock = h("div", { class: "ay-pref-block" });
    langBlock.append(h("span", { class: "ay-pref-label" }, t("uiLangLabel")));
    const langSeg = h("div", { class: "ay-pref-seg ay-pref-seg-2" });
    for (const [code, label] of [
      ["tr", "Türkçe"],
      ["en", "English"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(loc === code),
        },
        label
      );
      btn.addEventListener("click", () => {
        AyascellI18n.setLocale(code);
      });
      langSeg.append(btn);
    }
    langBlock.append(langSeg);
    appearanceSection.append(langBlock);
  }

  function renderPerformance() {
    if (!performanceSection) {
      return;
    }
    performanceSection.replaceChildren();

    const head = h("div", { class: "ay-pref-head" });
    head.append(
      h("h2", { class: "ay-pref-title" }, t("ayascellPerfTitle")),
      h("p", { class: "ay-pref-desc" }, t("ayascellPerfDesc"))
    );
    performanceSection.append(head);

    const memEnabled = Services.prefs.getBoolPref(PREF_MEM_SAVER, true);
    performanceSection.append(
      makeToggle(
        t("memSaverEnableLabel"),
        t("memSaverEnableDesc"),
        memEnabled,
        val => {
          Services.prefs.setBoolPref(PREF_MEM_SAVER, val);
          renderPerformance();
        }
      )
    );

    const timeoutRow = h("div", { class: "ay-pref-block" });
    timeoutRow.append(h("span", { class: "ay-pref-label" }, t("memSaverTimeoutLabel")));
    const timeoutSeg = h("div", { class: "ay-pref-seg" });
    const curMin = Services.prefs.getIntPref(PREF_MEM_TIMEOUT, 15);
    for (const [mins, labelKey] of [
      [5, "memSaverMin5"],
      [15, "memSaverMin15"],
      [30, "memSaverMin30"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(curMin === mins),
        },
        t(labelKey)
      );
      if (!memEnabled) {
        btn.disabled = true;
      }
      btn.addEventListener("click", () => {
        Services.prefs.setIntPref(PREF_MEM_TIMEOUT, mins);
        renderPerformance();
      });
      timeoutSeg.append(btn);
    }
    timeoutRow.append(timeoutSeg);
    performanceSection.append(timeoutRow);
  }

  function renderPrivacy() {
    if (!privacySection) {
      return;
    }
    privacySection.replaceChildren();

    const head = h("div", { class: "ay-pref-head" });
    head.append(
      h("h2", { class: "ay-pref-title" }, t("ayascellPrivacyTitle")),
      h("p", { class: "ay-pref-desc" }, t("ayascellPrivacyDesc"))
    );
    privacySection.append(head);

    const telemetryOn = Services.prefs.getBoolPref("toolkit.telemetry.enabled", false);
    const crashOn = Services.prefs.getBoolPref(
      "browser.crashReports.unsubmittedCheck.autoSubmit2",
      false
    );
    const httpsOn = Services.prefs.getBoolPref("dom.security.https_only_mode", true);
    const gpcOn = Services.prefs.getBoolPref("privacy.globalprivacycontrol.enabled", true);

    const badges = h("div", { class: "ay-pref-badges" });
    for (const [labelKey, good] of [
      ["privacyBadgeTelemetryOff", !telemetryOn],
      ["privacyBadgeCrashOff", !crashOn],
      ["privacyBadgeHttpsOnly", httpsOn],
      ["privacyBadgeGpc", gpcOn],
    ]) {
      const badge = h("span", {
        class: "ay-pref-badge",
        "data-state": good ? "good" : "muted",
      });
      badge.append(
        h("span", { class: "ay-pref-badge-dot" }),
        h("span", {}, t(labelKey))
      );
      badges.append(badge);
    }
    privacySection.append(badges);
  }

  function renderHome() {
    if (!homeSection) {
      return;
    }
    homeSection.replaceChildren();

    const head = h("div", { class: "ay-pref-head" });
    head.append(
      h("h2", { class: "ay-pref-title" }, t("ayascellNewtabCardTitle")),
      h("p", { class: "ay-pref-desc" }, t("ayascellNewtabCardDesc"))
    );
    homeSection.append(head);

    // Background style
    const bgBlock = h("div", { class: "ay-pref-block" });
    bgBlock.append(h("span", { class: "ay-pref-label" }, t("newtabBgLabel")));
    const bgOptions = [
      ["tint", "newtabBgTint"],
      ["obsidian", "newtabBgObsidian"],
      ["aurora", "newtabBgAurora"],
      ["grid", "newtabBgGrid"],
      ["image", "newtabBgImage"],
    ];
    const rawBg = Services.prefs.getStringPref(PREF_NT_BG, "tint");
    const curBg = bgOptions.some(([val]) => val === rawBg) ? rawBg : "tint";
    const bgSeg = h("div", { class: "ay-pref-seg ay-pref-seg-bg" });
    for (const [val, labelKey] of bgOptions) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(curBg === val),
        },
        t(labelKey)
      );
      btn.addEventListener("click", () => {
        Services.prefs.setStringPref(PREF_NT_BG, val);
        renderHome();
      });
      bgSeg.append(btn);
    }
    bgBlock.append(bgSeg);

    if (curBg === "image") {
      const wallActions = h("div", { class: "ay-pref-actions" });
      const fileInput = h("input", {
        type: "file",
        accept: "image/avif,image/bmp,image/gif,image/jpeg,image/png,image/webp",
        hidden: "hidden",
      });
      fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        const saver = getChromeWin()?.AyascellWindow?._saveWallpaperFile;
        if (file && saver) {
          saver.call(getChromeWin().AyascellWindow, file).then(renderHome);
        }
        fileInput.value = "";
      });
      const uploadBtn = h(
        "button",
        { class: "ay-pref-btn", type: "button" },
        t("wallpaperUploadBtn")
      );
      uploadBtn.addEventListener("click", () => fileInput.click());
      wallActions.append(uploadBtn, fileInput);
      if (Services.prefs.getStringPref(PREF_NT_BG_IMAGE, "")) {
        const removeBtn = h(
          "button",
          { class: "ay-pref-btn ay-pref-btn-danger", type: "button" },
          t("wallpaperRemoveBtn")
        );
        removeBtn.addEventListener("click", () => {
          const remover = getChromeWin()?.AyascellWindow?._removeWallpaperFile;
          if (remover) {
            remover.call(getChromeWin().AyascellWindow).then(renderHome);
          }
        });
        wallActions.append(removeBtn);
      }
      bgBlock.append(wallActions);
    }
    homeSection.append(bgBlock);

    // Clock & New Tab toggles
    homeSection.append(
      makeToggle(
        t("newtabShowClockLabel"),
        "",
        Services.prefs.getBoolPref(PREF_NT_SHOW_CLOCK, true),
        val => Services.prefs.setBoolPref(PREF_NT_SHOW_CLOCK, val)
      )
    );

    const styleBlock = h("div", { class: "ay-pref-block" });
    styleBlock.append(h("span", { class: "ay-pref-label" }, t("newtabClockStyleLabel")));
    const styleSeg = h("div", { class: "ay-pref-seg" });
    const rawStyle = Services.prefs.getStringPref(PREF_NT_CLOCK_STYLE, "minimal");
    const curStyle = ["minimal", "card", "blob"].includes(rawStyle)
      ? rawStyle
      : "minimal";
    for (const [val, labelKey] of [
      ["minimal", "newtabClockMinimal"],
      ["card", "newtabClockCard"],
      ["blob", "newtabClockBlob"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(curStyle === val),
        },
        t(labelKey)
      );
      btn.addEventListener("click", () => {
        Services.prefs.setStringPref(PREF_NT_CLOCK_STYLE, val);
        renderHome();
      });
      styleSeg.append(btn);
    }
    styleBlock.append(styleSeg);
    homeSection.append(styleBlock);

    const fmtBlock = h("div", { class: "ay-pref-block" });
    fmtBlock.append(h("span", { class: "ay-pref-label" }, t("newtabClockFormatLabel")));
    const fmtSeg = h("div", { class: "ay-pref-seg ay-pref-seg-2" });
    const curFmt = Services.prefs.getStringPref(PREF_NT_CLOCK_FORMAT, "24");
    for (const [val, labelKey] of [
      ["24", "newtabClock24"],
      ["12", "newtabClock12"],
    ]) {
      const btn = h(
        "button",
        {
          class: "ay-pref-seg-btn",
          type: "button",
          "data-active": String(curFmt === val),
        },
        t(labelKey)
      );
      btn.addEventListener("click", () => {
        Services.prefs.setStringPref(PREF_NT_CLOCK_FORMAT, val);
        renderHome();
      });
      fmtSeg.append(btn);
    }
    fmtBlock.append(fmtSeg);
    homeSection.append(fmtBlock);

    homeSection.append(
      makeToggle(
        t("newtabShowGreetingLabel"),
        "",
        Services.prefs.getBoolPref(PREF_NT_SHOW_GREETING, true),
        val => Services.prefs.setBoolPref(PREF_NT_SHOW_GREETING, val)
      ),
      makeToggle(
        t("newtabShowQuickBarLabel"),
        "",
        Services.prefs.getBoolPref(PREF_NT_SHOW_QUICKBAR, true),
        val => Services.prefs.setBoolPref(PREF_NT_SHOW_QUICKBAR, val)
      )
    );
  }

  function rewriteSupportLinks() {
    const pane = document.getElementById("mainPrefPane");
    if (!pane) {
      return;
    }
    const visited = new Set();
    const stack = [pane];
    while (stack.length) {
      const root = stack.pop();
      if (!root || visited.has(root)) {
        continue;
      }
      visited.add(root);
      let links = [];
      try {
        links = [...root.querySelectorAll("a[href], [href]")];
      } catch {
        links = [];
      }
      for (const el of links) {
        const href = el.getAttribute?.("href");
        if (!href || !/^https?:/i.test(href)) {
          continue;
        }
        try {
          const url = new URL(href);
          const host = url.hostname.toLowerCase();
          let replacement = null;
          if (host === "connect.mozilla.org" || host === "ideas.mozilla.org") {
            replacement = AYASCELL_FORUM_URL;
          } else if (
            host === "mozilla.org" ||
            host.endsWith(".mozilla.org") ||
            host.endsWith(".mozilla.com") ||
            host.endsWith(".firefox.com") ||
            host.endsWith(".mozilla.net")
          ) {
            replacement = AYASCELL_DISCUSSIONS_URL;
          }
          if (replacement && href !== replacement) {
            el.setAttribute("href", replacement);
          }
        } catch {}
      }
      let nodes = [];
      try {
        nodes = [...root.querySelectorAll("*")];
      } catch {
        nodes = [];
      }
      for (const el of nodes) {
        if (el.shadowRoot) {
          stack.push(el.shadowRoot);
        }
        if (
          el.renderRoot &&
          el.renderRoot !== el &&
          el.renderRoot !== el.shadowRoot
        ) {
          stack.push(el.renderRoot);
        }
      }
    }
  }

  function appImageStatusText(state) {
    switch (state.status) {
      case "checking":
        return t("appImageUpdateChecking");
      case "up-to-date":
        return t("appImageUpdateUpToDate", {
          version: state.currentVersion || "",
        });
      case "available":
        return t("appImageUpdateAvailable", {
          version: state.latestVersion || "",
        });
      case "downloading": {
        const total = Number(state.total) || 0;
        const percent = total
          ? Math.min(
              100,
              Math.round(((Number(state.progress) || 0) * 100) / total)
            )
          : 0;
        return t("appImageUpdateDownloading", { percent });
      }
      case "ready":
        return t("appImageUpdateReady", {
          version: state.latestVersion || state.currentVersion || "",
        });
      case "error": {
        const keys = {
          network: "appImageUpdateErrNetwork",
          download: "appImageUpdateErrDownload",
          verify: "appImageUpdateErrVerify",
          write: "appImageUpdateErrWrite",
        };
        return t(keys[state.errorCode] || "appImageUpdateErrGeneric");
      }
      default:
        return t("appImageUpdateIdle");
    }
  }

  function openAyascellUrl(url) {
    try {
      const win = getChromeWin();
      if (win?.openTrustedLinkIn) {
        win.openTrustedLinkIn(url, "tab");
        return;
      }
      if (typeof window.openTrustedLinkIn === "function") {
        window.openTrustedLinkIn(url, "tab");
        return;
      }
    } catch {}
    window.open(url, "_blank");
  }

  function renderAppImageUpdate() {
    if (!appImageSection) {
      return;
    }
    const state = AyascellAppImageUpdate.getState();
    appImageSection.replaceChildren();

    const head = h("div", { class: "ay-pref-head" });
    head.append(
      h("h2", { class: "ay-pref-title" }, t("appImageUpdateTitle")),
      h(
        "p",
        { class: "ay-pref-desc" },
        t("appImageUpdateDesc", { version: state.currentVersion || "" })
      )
    );
    appImageSection.append(head);

    const statusBlock = h("div", { class: "ay-pref-block" });
    statusBlock.append(
      h("span", { class: "ay-pref-label" }, t("appImageUpdateStatusLabel")),
      h(
        "span",
        {
          class: "ay-pref-appimage-status",
          "data-state": state.status,
        },
        appImageStatusText(state)
      )
    );
    if (state.status === "downloading") {
      const total = Number(state.total) || 0;
      const percent = total
        ? Math.min(
            100,
            Math.round(((Number(state.progress) || 0) * 100) / total)
          )
        : 0;
      const progress = h("div", { class: "ay-pref-progress" });
      const bar = h("div");
      bar.style.width = `${percent}%`;
      progress.append(bar);
      statusBlock.append(progress);
    }
    appImageSection.append(statusBlock);

    const actions = h("div", { class: "ay-pref-actions" });
    const busy = state.status === "checking" || state.status === "downloading";
    if (state.status !== "ready") {
      const checkBtn = h(
        "button",
        { class: "ay-pref-btn", type: "button" },
        t("appImageUpdateCheckBtn")
      );
      checkBtn.disabled = busy;
      checkBtn.addEventListener("click", () => {
        AyascellAppImageUpdate.checkForUpdates();
      });
      actions.append(checkBtn);
    }
    if (state.status === "available") {
      const downloadBtn = h(
        "button",
        { class: "ay-pref-btn ay-pref-btn-primary", type: "button" },
        t("appImageUpdateDownloadBtn")
      );
      downloadBtn.addEventListener("click", () => {
        AyascellAppImageUpdate.downloadAndInstall();
      });
      actions.append(downloadBtn);
    }
    if (state.status === "ready") {
      const restartBtn = h(
        "button",
        { class: "ay-pref-btn ay-pref-btn-primary", type: "button" },
        t("appImageUpdateRestartBtn")
      );
      restartBtn.addEventListener("click", () => {
        AyascellAppImageUpdate.restartAndApply();
      });
      actions.append(restartBtn);
    }
    const releaseLink = h(
      "a",
      {
        class: "ay-pref-link",
        href:
          state.releaseURL ||
          "https://github.com/AYASCELL/Ayascell-Browser/releases",
      },
      t("appImageUpdateReleasesLink")
    );
    releaseLink.addEventListener("click", ev => {
      ev.preventDefault();
      openAyascellUrl(releaseLink.getAttribute("href"));
    });
    actions.append(releaseLink);
    appImageSection.append(actions);

    appImageSection.append(
      makeToggle(
        t("appImageUpdateAutoCheckLabel"),
        t("appImageUpdateAutoCheckDesc"),
        Services.prefs.getBoolPref(
          AyascellAppImageUpdate.PREF_AUTO_CHECK,
          true
        ),
        val =>
          Services.prefs.setBoolPref(
            AyascellAppImageUpdate.PREF_AUTO_CHECK,
            val
          )
      ),
      makeToggle(
        t("appImageUpdateAutoDownloadLabel"),
        t("appImageUpdateAutoDownloadDesc"),
        Services.prefs.getBoolPref(
          AyascellAppImageUpdate.PREF_AUTO_DOWNLOAD,
          true
        ),
        val =>
          Services.prefs.setBoolPref(
            AyascellAppImageUpdate.PREF_AUTO_DOWNLOAD,
            val
          )
      )
    );
  }

  const BRAND_ICON = "chrome://branding/content/icon32.png";

  function brandSettingsIcons() {
    const aboutCat = document.getElementById("category-about-firefox");
    if (aboutCat) {
      aboutCat.setAttribute("iconsrc", BRAND_ICON);
      if ("iconSrc" in aboutCat) {
        aboutCat.iconSrc = BRAND_ICON;
      }
    }
    for (const el of document.querySelectorAll("setting-pane, moz-page-header")) {
      if (el.config?.iconSrc && String(el.config.iconSrc).includes("firefox.svg")) {
        el.config = { ...el.config, iconSrc: BRAND_ICON };
      }
      const attr = el.getAttribute?.("iconsrc");
      if (attr && attr.includes("firefox.svg")) {
        el.setAttribute("iconsrc", BRAND_ICON);
      }
      if (typeof el.iconSrc === "string" && el.iconSrc.includes("firefox.svg")) {
        el.iconSrc = BRAND_ICON;
      }
    }
    const queue = [document.body];
    let visited = 0;
    while (queue.length && visited < 1500) {
      const root = queue.shift();
      if (!root) {
        continue;
      }
      visited++;
      const nodes = root.querySelectorAll
        ? root.querySelectorAll(
            "setting-pane, setting-group, moz-page-header, moz-page-nav-button, moz-box-button, moz-box-item, setting-control, img, image"
          )
        : [];
      for (const el of nodes) {
        if (el.config?.iconSrc && String(el.config.iconSrc).includes("firefox.svg")) {
          el.config = { ...el.config, iconSrc: BRAND_ICON };
        }
        const iconAttr = el.getAttribute?.("iconsrc");
        if (iconAttr && iconAttr.includes("firefox.svg")) {
          el.setAttribute("iconsrc", BRAND_ICON);
          if ("iconSrc" in el) {
            el.iconSrc = BRAND_ICON;
          }
        } else if (typeof el.iconSrc === "string" && el.iconSrc.includes("firefox.svg")) {
          el.iconSrc = BRAND_ICON;
        }
        const srcAttr = el.getAttribute?.("src");
        if (srcAttr && srcAttr.includes("firefox.svg")) {
          el.setAttribute("src", BRAND_ICON);
        }
        if (el.renderRoot && el.renderRoot !== el) {
          queue.push(el.renderRoot);
        }
        if (el.shadowRoot && el.shadowRoot !== el.renderRoot) {
          queue.push(el.shadowRoot);
        }
      }
    }
  }

  function findSettingGroup(pane, groupId) {
    const direct = pane.querySelector(`setting-group[groupid="${groupId}"]`);
    if (direct) {
      return direct;
    }
    for (const sp of pane.querySelectorAll("setting-pane")) {
      const root = sp.renderRoot || sp.shadowRoot;
      const found = root?.querySelector?.(`setting-group[groupid="${groupId}"]`);
      if (found) {
        return found;
      }
    }
    return null;
  }

  function anchorSections() {
    const pane = document.getElementById("mainPrefPane");
    if (!pane) {
      return;
    }
    if (performanceSection) {
      const perfTarget = findSettingGroup(pane, "performance");
      if (perfTarget && perfTarget.parentNode) {
        if (performanceSection.nextSibling !== perfTarget) {
          perfTarget.parentNode.insertBefore(performanceSection, perfTarget);
        }
      } else if (performanceSection.parentNode !== pane) {
        pane.prepend(performanceSection);
      }
    }
    if (privacySection) {
      const dataTarget = findSettingGroup(pane, "dataCollection");
      if (dataTarget && dataTarget.parentNode) {
        if (privacySection.nextSibling !== dataTarget) {
          dataTarget.parentNode.insertBefore(privacySection, dataTarget);
        }
      } else if (privacySection.parentNode !== pane) {
        pane.prepend(privacySection);
      }
    }
    if (appImageSection) {
      const updatesTarget = findSettingGroup(pane, "updates");
      if (updatesTarget && updatesTarget.parentNode) {
        updatesTarget.classList.add("ayascell-appimage-hidden");
        if (appImageSection.nextSibling !== updatesTarget) {
          updatesTarget.parentNode.insertBefore(appImageSection, updatesTarget);
        }
      } else if (appImageSection.parentNode !== pane) {
        pane.prepend(appImageSection);
      }
    }
  }

  function syncVisibility(category = "") {
    if (category) {
      activeCategory = category;
    } else if (!activeCategory) {
      activeCategory =
        window.gLastCategory?.category ||
        (window.location.hash === "#home" ? "paneHome" : "") ||
        (window.location.hash === "#appearance" ? "paneAppearance" : "") ||
        (window.location.hash === "#privacy" ? "panePrivacy" : "") ||
        (window.location.hash === "#permissionsData" ? "panePermissionsData" : "") ||
        (window.location.hash === "#tabsBrowsing" ? "paneTabsBrowsing" : "") ||
        "paneGeneral";
    }
    if (appearanceSection) {
      appearanceSection.hidden = activeCategory !== "paneAppearance";
    }
    if (homeSection) {
      homeSection.hidden = activeCategory !== "paneHome";
    }
    if (performanceSection) {
      const showPerf =
        activeCategory === "paneGeneral" ||
        activeCategory === "paneTabsBrowsing";
      performanceSection.hidden = !showPerf;
    }
    if (privacySection) {
      const showPriv =
        activeCategory === "panePrivacy" ||
        activeCategory === "panePermissionsData";
      privacySection.hidden = !showPriv;
    }
    if (appImageSection) {
      appImageSection.hidden =
        activeCategory !== "paneAbout" && activeCategory !== "about";
    }
  }

  function hidePolicyNotice() {
    if (!AyascellAppImageUpdate.isAppImage()) {
      return;
    }
    const notice = document.getElementById("policies-container-content");
    if (notice) {
      notice.setAttribute("hidden", "true");
    }
  }

  function mountSections() {
    const pane = document.getElementById("mainPrefPane");
    if (!pane || appearanceSection) {
      return;
    }
    appearanceSection = h("section", {
      id: "ayascell-appearance-section",
      class: "ay-pref-section",
      "data-category": "paneAppearance",
      hidden: "hidden",
    });
    homeSection = h("section", {
      id: "ayascell-home-section",
      class: "ay-pref-section",
      "data-category": "paneHome",
      hidden: "hidden",
    });
    performanceSection = h("section", {
      id: "ayascell-performance-section",
      class: "ay-pref-section",
      "data-category": "paneGeneral",
      hidden: "hidden",
    });
    privacySection = h("section", {
      id: "ayascell-privacy-section",
      class: "ay-pref-section",
      "data-category": "panePrivacy",
      hidden: "hidden",
    });
    pane.prepend(homeSection, appearanceSection, performanceSection, privacySection);
    if (AyascellAppImageUpdate.isAppImage()) {
      AyascellAppImageUpdate.init();
      if (!appImageSection) {
        appImageSection = h("section", {
          id: "ayascell-appimage-update-section",
          class: "ay-pref-section",
          "data-category": "paneAbout",
          hidden: "hidden",
        });
        pane.prepend(appImageSection);
        if (!appImageHooked) {
          appImageHooked = true;
          appImageListener = () => renderAppImageUpdate();
          AyascellAppImageUpdate.addListener(appImageListener);
        }
      }
      renderAppImageUpdate();
    }
    anchorSections();
    renderAppearance();
    renderHome();
    renderPerformance();
    renderPrivacy();
    syncVisibility();
    brandSettingsIcons();
    rewriteSupportLinks();
    hidePolicyNotice();
  }

  const WATCHED_PREFS = [
    PREF_VERTICAL,
    PREF_LOCALE,
    PREF_NT_BG,
    PREF_NT_BG_IMAGE,
    PREF_NT_SHOW_CLOCK,
    PREF_NT_CLOCK_STYLE,
    PREF_NT_CLOCK_FORMAT,
    PREF_NT_SHOW_GREETING,
    PREF_NT_SHOW_QUICKBAR,
    PREF_MEM_SAVER,
    PREF_MEM_TIMEOUT,
    "toolkit.telemetry.enabled",
    "browser.crashReports.unsubmittedCheck.autoSubmit2",
    "dom.security.https_only_mode",
    "privacy.globalprivacycontrol.enabled",
  ];

  const obs = {
    observe: (_s, topic, data) => {
      if (topic === AyascellTheme.TOPIC) {
        applyTheme();
        syncAccentControls();
        return;
      }
      if (topic === "nsPref:changed") {
        if (data === PREF_LOCALE) {
          renderAppearance();
          renderHome();
          renderPerformance();
          renderPrivacy();
        } else if (data === PREF_VERTICAL) {
          renderAppearance();
          renderHome();
        } else if (data === PREF_MEM_SAVER || data === PREF_MEM_TIMEOUT) {
          renderPerformance();
        } else if (
          data === "toolkit.telemetry.enabled" ||
          data === "browser.crashReports.unsubmittedCheck.autoSubmit2" ||
          data === "dom.security.https_only_mode" ||
          data === "privacy.globalprivacycontrol.enabled"
        ) {
          renderPrivacy();
        } else {
          renderHome();
        }
      }
    },
  };

  applyTheme();
  Services.obs.addObserver(obs, AyascellTheme.TOPIC);
  for (const p of WATCHED_PREFS) {
    Services.prefs.addObserver(p, obs);
  }

  document.addEventListener("DOMContentLoaded", mountSections, { once: true });
  document.addEventListener("Initialized", () => {
    mountSections();
    anchorSections();
    syncVisibility(window.gLastCategory?.category || "");
    brandSettingsIcons();
    rewriteSupportLinks();
    hidePolicyNotice();
  });
  document.addEventListener("paneshown", ev => {
    mountSections();
    anchorSections();
    syncVisibility(ev.detail?.category || "");
    brandSettingsIcons();
    rewriteSupportLinks();
    hidePolicyNotice();
    if (
      AyascellAppImageUpdate.isAppImage() &&
      ev.detail?.category === "paneAbout"
    ) {
      const state = AyascellAppImageUpdate.getState();
      if (state.status === "idle") {
        AyascellAppImageUpdate.checkForUpdates();
      }
    }
    window.setTimeout(() => {
      anchorSections();
      brandSettingsIcons();
      rewriteSupportLinks();
      hidePolicyNotice();
    }, 150);
  });
  window.addEventListener("unload", () => {
    if (appImageListener) {
      AyascellAppImageUpdate.removeListener(appImageListener);
      appImageListener = null;
    }
    Services.obs.removeObserver(obs, AyascellTheme.TOPIC);
    for (const p of WATCHED_PREFS) {
      Services.prefs.removeObserver(p, obs);
    }
  });
})();
