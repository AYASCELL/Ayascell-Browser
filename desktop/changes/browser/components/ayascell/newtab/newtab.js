/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

(() => {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PREF_BG = "ayascell.newtab.bg";
  const PREF_BG_IMAGE = "ayascell.newtab.bg.image";
  const PREF_SHOW_CLOCK = "ayascell.newtab.showClock";
  const PREF_CLOCK_STYLE = "ayascell.newtab.clockStyle";
  const PREF_CLOCK_FORMAT = "ayascell.newtab.clockFormat";
  const PREF_SHOW_GREETING = "ayascell.newtab.showGreeting";
  const PREF_SHOW_QUICKBAR = "ayascell.newtab.showQuickBar";
  const PREF_SHORTCUTS = "ayascell.newtab.shortcuts";
  const PREF_SEARCH_SUGGEST = "browser.search.suggest.enabled";
  const PREF_URLBAR_SUGGEST = "browser.urlbar.suggest.searches";
  const MAX_SUGGESTIONS = 10;

  const { AyascellTheme } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellTheme.sys.mjs"
  );
  const { AyascellI18n } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellI18n.sys.mjs"
  );
  const { AyascellWorkspaces } = ChromeUtils.importESModule(
    "resource:///modules/ayascell/AyascellWorkspaces.sys.mjs"
  );
  const { SearchSuggestionController } = ChromeUtils.importESModule(
    "moz-src:///toolkit/components/search/SearchSuggestionController.sys.mjs"
  );
  const { SearchService } = ChromeUtils.importESModule(
    "moz-src:///toolkit/components/search/SearchService.sys.mjs"
  );
  const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
    "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
  );

  const ICONS = {
    customize: [
      { tag: "path", d: "M3 5h10M3 11h10" },
      { tag: "circle", cx: "6", cy: "5", r: "1.6", fill: "currentColor" },
      { tag: "circle", cx: "10", cy: "11", r: "1.6", fill: "currentColor" },
    ],
    settings: [
      { tag: "circle", cx: "8", cy: "8", r: "2.4" },
      { tag: "path", d: "M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" },
    ],
    search: [
      { tag: "circle", cx: "7.2", cy: "7.2", r: "4.4" },
      { tag: "path", d: "M10.5 10.5l3 3" },
    ],
    arrow: [{ tag: "path", d: "M3.5 8h9M8.8 4.2L12.6 8l-3.8 3.8" }],
    close: [{ tag: "path", d: "M4 4l8 8M12 4l-8 8" }],
    bookmarks: [{ tag: "path", d: "M4 2.5h8v11L8 10.8 4 13.5z" }],
    history: [
      { tag: "circle", cx: "8", cy: "8", r: "5.5" },
      { tag: "path", d: "M8 4.8v3.4l2.2 1.4" },
    ],
    downloads: [
      { tag: "path", d: "M8 2.8v7M5.2 7.2L8 10l2.8-2.8M3 12.8h10" },
    ],
    calendar: [
      { tag: "rect", x: "2", y: "3.2", width: "12", height: "10.4", rx: "2.2" },
      { tag: "path", d: "M2 6.4h12M5.2 1.8v2.5M10.8 1.8v2.5" },
    ],
    clock: [
      { tag: "circle", cx: "8", cy: "8", r: "5.3" },
      { tag: "path", d: "M8 5.1v3.1l2.1 1.3" },
    ],
    moon: [
      { tag: "path", d: "M14 8.53A6 6 0 1 1 7.47 2 4.67 4.67 0 0 0 14 8.53z", fill: "currentColor", stroke: "none" },
      { tag: "path", d: "M12.5 1.4l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z", fill: "currentColor", stroke: "none" },
    ],
    sun: [
      { tag: "circle", cx: "8", cy: "8", r: "2.6", fill: "currentColor", stroke: "none" },
      { tag: "path", d: "M8 1.4v1.6M8 13v1.6M1.4 8h1.6M13 8h1.6M3.3 3.3l1.15 1.15M11.55 11.55l1.15 1.15M12.7 3.3l-1.15 1.15M4.45 11.55L3.3 12.7" },
    ],
    sparkle: [
      { tag: "path", d: "M8 1.2C8.6 5 11 7.4 14.8 8 11 8.6 8.6 11 8 14.8 7.4 11 5 8.6 1.2 8 5 7.4 7.4 5 8 1.2z", fill: "currentColor", stroke: "none" },
    ],
  };

  const AYAS_TOOLS_SHORTCUT = {
    id: "ayastools",
    name: "AyasTools",
    url: "https://ayastools.ayascell.com/",
    favicon: "https://ayastools.ayascell.com/favicon.svg",
  };

  const DEFAULT_SHORTCUTS = [
    {
      id: "github",
      name: "GitHub",
      url: "https://github.com/",
      favicon: "https://github.com/favicon.ico",
    },
    {
      id: "youtube",
      name: "YouTube",
      url: "https://www.youtube.com/",
      favicon: "https://www.youtube.com/favicon.ico",
    },
    {
      id: "wikipedia",
      name: "Wikipedia",
      url: "https://www.wikipedia.org/",
      favicon: "https://www.wikipedia.org/static/favicon/wikipedia.ico",
    },
    { ...AYAS_TOOLS_SHORTCUT },
  ];
  const DEFAULT_FAVICON_BY_ID = new Map(
    DEFAULT_SHORTCUTS.map(s => [s.id, s.favicon])
  );

  function faviconCandidates(sc) {
    const out = [];
    const push = url => {
      if (url && !out.includes(url)) {
        out.push(url);
      }
    };
    push(sc.favicon);
    push(DEFAULT_FAVICON_BY_ID.get(sc.id));
    try {
      push(`${new URL(sc.url).origin}/favicon.ico`);
    } catch {}
    push(`page-icon:${sc.url}#size=64`);
    return out;
  }

  const getChromeWin = () => window.browsingContext?.topChromeWindow || null;
  const $ = id => document.getElementById(id);
  const t = (key, vars = null) => AyascellI18n.t(key, vars);

  function svg(name) {
    const el = document.createElementNS(SVG_NS, "svg");
    el.setAttribute("viewBox", "0 0 16 16");
    el.setAttribute("class", "nt-svg");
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

  function safeUrl(raw) {
    let s = String(raw || "").trim();
    if (!s) {
      throw new Error(
        AyascellI18n.getLocale() === "en" ? "URL cannot be empty." : "URL boş olamaz."
      );
    }
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) {
      s = "https://" + s;
    }
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      throw new Error(
        AyascellI18n.getLocale() === "en"
          ? "Only http:// and https:// URLs are allowed."
          : "Yalnızca http:// ve https:// adreslerine izin verilir."
      );
    }
    return u.href;
  }

  function loadShortcuts() {
    try {
      const raw = Services.prefs.getStringPref(PREF_SHORTCUTS, "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          let replaced = false;
          const migrated = parsed.map(sc => {
            const url = String(sc?.url || "");
            const isGmail =
              sc &&
              (sc.id === "gmail" ||
                /^https?:\/\/(?:mail\.google\.com|gmail\.com)(?:\/|$)/i.test(url));
            if (!isGmail) {
              return sc;
            }
            replaced = true;
            return { ...AYAS_TOOLS_SHORTCUT };
          });
          if (replaced) {
            saveShortcuts(migrated);
          }
          return migrated;
        }
      }
    } catch {}
    return DEFAULT_SHORTCUTS.map(s => ({ ...s }));
  }

  function saveShortcuts(list) {
    Services.prefs.setStringPref(PREF_SHORTCUTS, JSON.stringify(list));
  }

  function activeWorkspaceColor() {
    const win = getChromeWin();
    const id =
      win?.AyascellWindow?._activeWorkspaceId || AyascellWorkspaces.getActiveId();
    return AyascellWorkspaces.getById(id)?.accentColor || null;
  }

  let shortcuts = loadShortcuts();
  let editingId = null;

  const suggestionController = new SearchSuggestionController();
  let suggestionItems = [];
  let suggestionIndex = -1;
  let suggestionTimer = null;
  let suggestionSeq = 0;

  function suggestionsAllowed() {
    return (
      Services.prefs.getBoolPref(PREF_SEARCH_SUGGEST, true) &&
      Services.prefs.getBoolPref(PREF_URLBAR_SUGGEST, true)
    );
  }

  function isPrivateTab() {
    try {
      const win = getChromeWin();
      return Boolean(win && PrivateBrowsingUtils.isWindowPrivate(win));
    } catch {
      return false;
    }
  }

  function hideSuggestions() {
    suggestionItems = [];
    suggestionIndex = -1;
    const list = $("nt-suggestions");
    list.replaceChildren();
    list.hidden = true;
    $("nt-search-input").setAttribute("aria-expanded", "false");
  }

  function renderSuggestions() {
    const list = $("nt-suggestions");
    list.replaceChildren();
    if (!suggestionItems.length) {
      list.hidden = true;
      $("nt-search-input").setAttribute("aria-expanded", "false");
      return;
    }
    const query = $("nt-search-input").value.trim().toLowerCase();
    for (let i = 0; i < suggestionItems.length; i++) {
      const value = suggestionItems[i];
      const item = document.createElement("li");
      item.className = "nt-suggestion";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.dataset.index = String(i);

      const icon = document.createElement("span");
      icon.className = "nt-suggestion-icon";
      icon.append(svg("search"));

      const text = document.createElement("span");
      text.className = "nt-suggestion-text";
      if (query && value.toLowerCase().startsWith(query)) {
        const match = document.createElement("strong");
        match.textContent = value.slice(0, query.length);
        text.append(match, document.createTextNode(value.slice(query.length)));
      } else {
        text.textContent = value;
      }

      item.append(icon, text);
      item.addEventListener("mousedown", ev => {
        ev.preventDefault();
        chooseSuggestion(Number(item.dataset.index));
      });
      list.append(item);
    }
    list.hidden = false;
    $("nt-search-input").setAttribute("aria-expanded", "true");
  }

  function updateSuggestionActive(step) {
    if (!suggestionItems.length) {
      return;
    }
    const max = suggestionItems.length - 1;
    if (suggestionIndex < 0) {
      suggestionIndex = step > 0 ? 0 : max;
    } else {
      suggestionIndex = Math.max(0, Math.min(max, suggestionIndex + step));
    }
    const nodes = $("nt-suggestions").children;
    for (let i = 0; i < nodes.length; i++) {
      const active = i === suggestionIndex;
      nodes[i].classList.toggle("nt-suggestion-active", active);
      nodes[i].setAttribute("aria-selected", active ? "true" : "false");
      if (active) {
        nodes[i].scrollIntoView({ block: "nearest" });
      }
    }
  }

  async function fetchSuggestions(query) {
    const seq = ++suggestionSeq;
    if (!query || !suggestionsAllowed()) {
      suggestionController.stop();
      hideSuggestions();
      return;
    }
    let engine = null;
    try {
      await SearchService.init();
      engine = SearchService.defaultEngine;
      if (!engine) {
        engine = await SearchService.getDefault();
      }
    } catch {
      return;
    }
    if (!engine || seq !== suggestionSeq) {
      return;
    }
    let result = null;
    try {
      result = await suggestionController.fetch({
        searchString: query,
        inPrivateBrowsing: isPrivateTab(),
        engine,
        maxLocalResults: 4,
        maxRemoteResults: 8,
      });
    } catch {
      result = null;
    }
    if (seq !== suggestionSeq) {
      return;
    }
    if (!result) {
      hideSuggestions();
      return;
    }
    const seen = new Set();
    const values = [];
    for (const entry of [...(result.local || []), ...(result.remote || [])]) {
      const value = entry?.value;
      if (!value || seen.has(value)) {
        continue;
      }
      seen.add(value);
      values.push(value);
      if (values.length >= MAX_SUGGESTIONS) {
        break;
      }
    }
    suggestionItems = values;
    suggestionIndex = -1;
    renderSuggestions();
  }

  function submitSearch(raw) {
    const q = String(raw || "").trim();
    if (!q) {
      return;
    }
    clearTimeout(suggestionTimer);
    suggestionController.stop();
    suggestionSeq++;
    hideSuggestions();
    const win = getChromeWin();
    if (win?.gURLBar) {
      win.gURLBar.value = q;
      win.gURLBar.setResultForCurrentValue?.(null);
      win.gURLBar.handleCommand();
      return;
    }
    window.location.href = `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
  }

  function chooseSuggestion(index) {
    const value = suggestionItems[index];
    if (!value) {
      return;
    }
    $("nt-search-input").value = value;
    submitSearch(value);
  }

  const BG_STYLES = new Set(["tint", "obsidian", "aurora", "grid", "image"]);

  function applyTheme() {
    AyascellTheme.applyToDocument(document, activeWorkspaceColor());
    const rawBg = Services.prefs.getStringPref(PREF_BG, "tint");
    const bg = BG_STYLES.has(rawBg) ? rawBg : "tint";
    const imgFile = Services.prefs.getStringPref(PREF_BG_IMAGE, "");
    document.body.setAttribute("data-bg", bg);
    if (imgFile) {
      const uri = PathUtils.toFileURI(
        PathUtils.join(PathUtils.profileDir, "ayascell-newtab", imgFile)
      );
      document.documentElement.style.setProperty("--nt-wallpaper", `url("${uri}")`);
    } else {
      document.documentElement.style.removeProperty("--nt-wallpaper");
    }
    $("nt-wall-actions").hidden = bg !== "image";
    $("nt-wall-remove").hidden = !imgFile;
    for (const btn of document.querySelectorAll("#nt-opt-bg .nt-seg-btn")) {
      const active = btn.dataset.bg === bg;
      btn.setAttribute("data-active", String(active));
      btn.setAttribute("aria-pressed", String(active));
    }
    const mode = AyascellTheme.getMode();
    for (const btn of document.querySelectorAll("#nt-opt-theme .nt-seg-btn")) {
      const active = btn.dataset.themeMode === mode;
      btn.setAttribute("data-active", String(active));
      btn.setAttribute("aria-pressed", String(active));
    }
  }

  function applyStrings() {
    const en = AyascellI18n.getLocale() === "en";
    document.documentElement.lang = en ? "en" : "tr";
    document.title = t("newTabInWs");
    $("nt-customize-toggle").title = t("customizeNewtabTip");
    $("nt-customize-toggle").setAttribute("aria-label", t("customizeNewtabTip"));
    $("nt-search-input").placeholder = en
      ? "Search the web or enter an address"
      : "Web'de arayın veya adres yazın";
    $("nt-suggestions").setAttribute(
      "aria-label",
      en ? "Search suggestions" : "Arama önerileri"
    );
    $("nt-drawer-title").textContent = t("settingsTabNewtab");
    $("nt-lbl-theme").textContent = t("themeLabel");
    $("nt-lbl-bg").textContent = t("newtabBgLabel");
    $("nt-wall-upload").textContent = t("wallpaperUploadBtn");
    $("nt-wall-remove").textContent = t("wallpaperRemoveBtn");
    $("nt-lbl-clock").textContent = t("newtabShowClockLabel");
    $("nt-lbl-clock-style").textContent = t("newtabClockStyleLabel");
    for (const el of document.querySelectorAll("[data-i18n-key]")) {
      el.textContent = t(el.dataset.i18nKey);
    }
    $("nt-lbl-clock-fmt").textContent = t("newtabClockFormatLabel");
    $("nt-opt-clock-fmt").options[0].textContent = t("newtabClock24");
    $("nt-opt-clock-fmt").options[1].textContent = t("newtabClock12");
    $("nt-lbl-greeting").textContent = t("newtabShowGreetingLabel");
    $("nt-lbl-quickbar").textContent = t("newtabShowQuickBarLabel");
    $("nt-all-settings-btn").textContent = t("allAyascellSettingsBtn");
    $("nt-lbl-sc-name").textContent = t("labelName");
    $("nt-lbl-sc-url").textContent = "URL";
    $("nt-sc-delete").textContent = t("btnRemove");
    $("nt-sc-cancel").textContent = t("btnCancel");
    $("nt-sc-save").textContent = t("btnSave");

    $("nt-qb-bookmarks").replaceChildren(
      svg("bookmarks"),
      document.createTextNode(t("quickBarBookmarks"))
    );
    $("nt-qb-history").replaceChildren(
      svg("history"),
      document.createTextNode(t("quickBarHistory"))
    );
    $("nt-qb-downloads").replaceChildren(
      svg("downloads"),
      document.createTextNode(t("quickBarDownloads"))
    );
    $("nt-qb-settings").replaceChildren(
      svg("settings"),
      document.createTextNode(t("settingsBtn"))
    );
  }

  const CLOCK_STYLES = new Set(["minimal", "card", "blob"]);

  function normalizeClockStyle(rawStyle) {
    return CLOCK_STYLES.has(rawStyle) ? rawStyle : "minimal";
  }

  function updateClock() {
    const showClock = Services.prefs.getBoolPref(PREF_SHOW_CLOCK, true);
    const rawStyle = Services.prefs.getStringPref(PREF_CLOCK_STYLE, "minimal");
    const clockStyle = normalizeClockStyle(rawStyle);
    const clockFmt = Services.prefs.getStringPref(PREF_CLOCK_FORMAT, "24");
    const showGreeting = Services.prefs.getBoolPref(PREF_SHOW_GREETING, true);
    const showQuickBar = Services.prefs.getBoolPref(PREF_SHOW_QUICKBAR, true);

    $("nt-clock-wrap").hidden = !showClock;
    $("nt-clock-wrap").setAttribute("data-style", clockStyle);
    document.body.setAttribute("data-clock-style", clockStyle);
    $("nt-quickbar").hidden = !showQuickBar;
    $("nt-greeting").hidden = !showGreeting;

    $("nt-opt-clock").checked = showClock;
    for (const btn of document.querySelectorAll("#nt-opt-clock-style .nt-seg-btn")) {
      const active = btn.dataset.clockStyle === clockStyle;
      btn.setAttribute("data-active", String(active));
      btn.setAttribute("aria-pressed", String(active));
    }
    $("nt-opt-clock-fmt").value = clockFmt === "12" ? "12" : "24";
    $("nt-opt-greeting").checked = showGreeting;
    $("nt-opt-quickbar").checked = showQuickBar;

    const now = new Date();
    let hours = now.getHours();
    $("nt-clock-wrap").setAttribute(
      "data-phase",
      hours >= 6 && hours < 18 ? "day" : "night"
    );
    let greetingKey = "greetingNight";
    if (hours >= 5 && hours < 12) {
      greetingKey = "greetingMorning";
    } else if (hours >= 12 && hours < 18) {
      greetingKey = "greetingAfternoon";
    } else if (hours >= 18 && hours < 23) {
      greetingKey = "greetingEvening";
    }
    $("nt-greeting").textContent = t(greetingKey);

    let period = "";
    if (clockFmt === "12") {
      period = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
    }
    const hh = String(hours).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    $("nt-clock-hh").textContent = hh;
    $("nt-clock-mm").textContent = mm;
    $("nt-clock-period").textContent = period;
    $("nt-clock-m-hh").textContent = hh;
    $("nt-clock-m-mm").textContent = mm;
    $("nt-clock-m-period").textContent = period;

    const locale = AyascellI18n.getLocale() === "en" ? "en-US" : "tr-TR";
    $("nt-date").textContent = now.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    const datePart = now.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const weekdayPart = now.toLocaleDateString(locale, { weekday: "long" });
    $("nt-date-modern").textContent = `${datePart}, ${weekdayPart}`;
    const compact = {
      day: "numeric",
      month: "long",
      weekday: "long",
    };
    $("nt-date-compact").textContent = now.toLocaleDateString(locale, compact);
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );
    $("nt-clock-next-date").textContent = tomorrow.toLocaleDateString(
      locale,
      compact
    );
  }

  function renderShortcuts() {
    const grid = $("nt-shortcuts");
    grid.replaceChildren();
    for (const sc of shortcuts) {
      const tile = document.createElement("a");
      tile.className = "nt-tile";
      tile.href = sc.url;
      tile.title = sc.url;

      const badge = document.createElement("span");
      badge.className = "nt-tile-badge";
      const fallback = document.createElement("span");
      fallback.className = "nt-tile-fallback";
      fallback.textContent = (sc.name || "?").charAt(0).toUpperCase();

      const img = document.createElement("img");
      img.className = "nt-tile-favicon";
      img.alt = "";
      img.decoding = "async";
      const candidates = faviconCandidates(sc);
      let idx = 0;
      const tryNext = () => {
        if (idx >= candidates.length) {
          img.remove();
          fallback.hidden = false;
          return;
        }
        const url = candidates[idx++];
        img.dataset.isPageIcon = url.startsWith("page-icon:") ? "1" : "0";
        img.src = url;
      };
      img.addEventListener("error", tryNext);
      img.addEventListener("load", () => {
        if (img.naturalWidth === 0) {
          tryNext();
          return;
        }
        if (img.dataset.isPageIcon === "1" && img.naturalWidth <= 16) {
          tryNext();
          return;
        }
        fallback.hidden = true;
      });
      fallback.hidden = true;
      tryNext();
      badge.append(img, fallback);

      const label = document.createElement("span");
      label.className = "nt-tile-name";
      label.textContent = sc.name;

      const editBtn = document.createElement("button");
      editBtn.className = "nt-tile-edit";
      editBtn.type = "button";
      editBtn.textContent = "⋮";
      editBtn.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        openShortcutModal(sc);
      });

      tile.append(badge, label, editBtn);
      grid.append(tile);
    }

    const addTile = document.createElement("button");
    addTile.className = "nt-tile";
    addTile.type = "button";
    const addBadge = document.createElement("span");
    addBadge.className = "nt-tile-badge";
    addBadge.textContent = "+";
    const addLabel = document.createElement("span");
    addLabel.className = "nt-tile-name";
    addLabel.textContent =
      AyascellI18n.getLocale() === "en" ? "Add Shortcut" : "Kısayol Ekle";
    addTile.append(addBadge, addLabel);
    addTile.addEventListener("click", () => openShortcutModal(null));
    grid.append(addTile);
  }

  function openShortcutModal(sc) {
    const en = AyascellI18n.getLocale() === "en";
    editingId = sc ? sc.id : null;
    $("nt-modal-title").textContent = sc
      ? en ? "Edit Shortcut" : "Kısayolu Düzenle"
      : en ? "Add Shortcut" : "Kısayol Ekle";
    $("nt-sc-name").value = sc ? sc.name : "";
    $("nt-sc-url").value = sc ? sc.url : "";
    $("nt-sc-error").textContent = "";
    $("nt-sc-delete").hidden = !sc;
    $("nt-shortcut-modal").showModal();
  }

  // Static SVG icons
  $("nt-customize-toggle").replaceChildren(svg("customize"));
  $("nt-search-icon").replaceChildren(svg("search"));
  $("nt-search-btn").replaceChildren(svg("arrow"));
  $("nt-drawer-close").replaceChildren(svg("close"));
  $("nt-clock-head-icon").replaceChildren(svg("calendar"));
  $("nt-clock-next-icon").replaceChildren(svg("clock"));
  const deco = $("nt-clock-deco");
  const moonIcon = svg("moon");
  moonIcon.classList.add("nt-deco-moon");
  const sunIcon = svg("sun");
  sunIcon.classList.add("nt-deco-sun");
  deco.replaceChildren(moonIcon, sunIcon);
  for (const el of document.querySelectorAll(".nt-sparkle")) {
    el.replaceChildren(svg("sparkle"));
  }

  // Events — always unified with Firefox's default search engine via gURLBar
  $("nt-search-form").addEventListener("submit", ev => {
    ev.preventDefault();
    submitSearch($("nt-search-input").value);
  });

  $("nt-search-input").addEventListener("input", () => {
    clearTimeout(suggestionTimer);
    suggestionSeq++;
    const q = $("nt-search-input").value.trim();
    if (!q || !suggestionsAllowed()) {
      suggestionController.stop();
      hideSuggestions();
      return;
    }
    suggestionTimer = setTimeout(() => fetchSuggestions(q), 120);
  });

  $("nt-search-input").addEventListener("keydown", ev => {
    if (ev.key === "ArrowDown") {
      if (suggestionItems.length) {
        ev.preventDefault();
        updateSuggestionActive(1);
      }
      return;
    }
    if (ev.key === "ArrowUp") {
      if (suggestionItems.length) {
        ev.preventDefault();
        updateSuggestionActive(-1);
      }
      return;
    }
    if (
      ev.key === "Enter" &&
      suggestionIndex >= 0 &&
      suggestionItems[suggestionIndex]
    ) {
      ev.preventDefault();
      chooseSuggestion(suggestionIndex);
      return;
    }
    if (ev.key === "Escape") {
      clearTimeout(suggestionTimer);
      suggestionController.stop();
      suggestionSeq++;
      hideSuggestions();
    }
  });

  $("nt-search-input").addEventListener("blur", () => {
    setTimeout(() => {
      if (document.activeElement !== $("nt-search-input")) {
        hideSuggestions();
      }
    }, 120);
  });

  $("nt-customize-toggle").addEventListener("click", ev => {
    ev.stopPropagation();
    $("nt-drawer").hidden = !$("nt-drawer").hidden;
  });
  $("nt-drawer-close").addEventListener("click", () => {
    $("nt-drawer").hidden = true;
  });
  document.addEventListener("mousedown", ev => {
    const drawer = $("nt-drawer");
    if (
      !drawer.hidden &&
      !drawer.contains(ev.target) &&
      !$("nt-customize-toggle").contains(ev.target)
    ) {
      drawer.hidden = true;
    }
  });
  window.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && !$("nt-drawer").hidden) {
      $("nt-drawer").hidden = true;
    }
  });

  $("nt-all-settings-btn").addEventListener("click", () => {
    $("nt-drawer").hidden = true;
    getChromeWin()?.AyascellWindow?.openSettingsModal("appearance");
  });

  $("nt-qb-bookmarks").addEventListener("click", () => {
    getChromeWin()?.SidebarController?.show("viewBookmarksSidebar");
  });
  $("nt-qb-history").addEventListener("click", () => {
    getChromeWin()?.SidebarController?.show("viewHistorySidebar");
  });
  $("nt-qb-downloads").addEventListener("click", () => {
    getChromeWin()?.BrowserCommands?.downloadsUI();
  });
  $("nt-qb-settings").addEventListener("click", () => {
    getChromeWin()?.AyascellWindow?.openSettingsModal("appearance");
  });

  for (const btn of document.querySelectorAll("#nt-opt-theme .nt-seg-btn")) {
    btn.addEventListener("click", () => {
      AyascellTheme.setMode(btn.dataset.themeMode);
      applyTheme();
    });
  }
  for (const btn of document.querySelectorAll("#nt-opt-bg .nt-seg-btn")) {
    btn.addEventListener("click", () => {
      Services.prefs.setStringPref(PREF_BG, btn.dataset.bg);
      applyTheme();
    });
  }
  $("nt-opt-clock").addEventListener("change", () => {
    Services.prefs.setBoolPref(PREF_SHOW_CLOCK, $("nt-opt-clock").checked);
    updateClock();
  });
  for (const btn of document.querySelectorAll("#nt-opt-clock-style .nt-seg-btn")) {
    btn.addEventListener("click", () => {
      Services.prefs.setStringPref(PREF_CLOCK_STYLE, btn.dataset.clockStyle);
      updateClock();
    });
  }
  $("nt-opt-clock-fmt").addEventListener("change", () => {
    Services.prefs.setStringPref(PREF_CLOCK_FORMAT, $("nt-opt-clock-fmt").value);
    updateClock();
  });
  $("nt-opt-greeting").addEventListener("change", () => {
    Services.prefs.setBoolPref(PREF_SHOW_GREETING, $("nt-opt-greeting").checked);
    updateClock();
  });
  $("nt-opt-quickbar").addEventListener("change", () => {
    Services.prefs.setBoolPref(PREF_SHOW_QUICKBAR, $("nt-opt-quickbar").checked);
    updateClock();
  });

  $("nt-wall-upload").addEventListener("click", () => $("nt-wall-file").click());
  $("nt-wall-file").addEventListener("change", () => {
    const file = $("nt-wall-file").files?.[0];
    if (!file) {
      return;
    }
    const win = getChromeWin();
    if (win?.AyascellWindow?._saveWallpaperFile) {
      win.AyascellWindow._saveWallpaperFile(file).then(applyTheme);
    }
    $("nt-wall-file").value = "";
  });
  $("nt-wall-remove").addEventListener("click", () => {
    const win = getChromeWin();
    if (win?.AyascellWindow?._removeWallpaperFile) {
      win.AyascellWindow._removeWallpaperFile().then(applyTheme);
    }
  });

  $("nt-sc-cancel").addEventListener("click", () => $("nt-shortcut-modal").close());
  $("nt-sc-delete").addEventListener("click", () => {
    if (editingId) {
      shortcuts = shortcuts.filter(s => s.id !== editingId);
      saveShortcuts(shortcuts);
      renderShortcuts();
    }
    $("nt-shortcut-modal").close();
  });
  $("nt-shortcut-form").addEventListener("submit", ev => {
    ev.preventDefault();
    try {
      const url = safeUrl($("nt-sc-url").value);
      const name = $("nt-sc-name").value.trim().slice(0, 32);
      if (!name) {
        throw new Error(
          AyascellI18n.getLocale() === "en" ? "Name cannot be empty." : "Ad boş olamaz."
        );
      }
      if (editingId) {
        const existing = shortcuts.find(s => s.id === editingId);
        if (existing) {
          existing.name = name;
          existing.url = url;
        }
      } else {
        shortcuts.push({ id: `sc-${Date.now().toString(36)}`, name, url });
      }
      saveShortcuts(shortcuts);
      renderShortcuts();
      $("nt-shortcut-modal").close();
    } catch (ex) {
      $("nt-sc-error").textContent = ex.message;
    }
  });

  const WATCHED_PREFS = [
    "ayascell.ui.locale",
    AyascellTheme.PREF_MODE,
    PREF_BG,
    PREF_BG_IMAGE,
    PREF_SHOW_CLOCK,
    PREF_CLOCK_STYLE,
    PREF_CLOCK_FORMAT,
    PREF_SHOW_GREETING,
    PREF_SHOW_QUICKBAR,
    PREF_SHORTCUTS,
    PREF_SEARCH_SUGGEST,
    PREF_URLBAR_SUGGEST,
  ];

  const obs = {
    observe: (_s, topic, data) => {
      if (topic === AyascellTheme.TOPIC) {
        applyTheme();
      } else if (topic === "nsPref:changed") {
        if (data === "ayascell.ui.locale") {
          applyStrings();
          renderShortcuts();
          updateClock();
        } else if (data === PREF_SHORTCUTS) {
          shortcuts = loadShortcuts();
          renderShortcuts();
        } else if (data === PREF_SEARCH_SUGGEST || data === PREF_URLBAR_SUGGEST) {
          clearTimeout(suggestionTimer);
          suggestionController.stop();
          suggestionSeq++;
          if (!suggestionsAllowed()) {
            hideSuggestions();
          } else {
            const q = $("nt-search-input").value.trim();
            if (q) {
              fetchSuggestions(q);
            }
          }
        } else if (
          data === PREF_BG ||
          data === PREF_BG_IMAGE ||
          data === AyascellTheme.PREF_MODE
        ) {
          applyTheme();
        } else {
          updateClock();
        }
      }
    },
  };
  Services.obs.addObserver(obs, AyascellTheme.TOPIC);
  for (const p of WATCHED_PREFS) {
    Services.prefs.addObserver(p, obs);
  }
  let clockTimerId = null;
  function clearClockTimer() {
    if (clockTimerId !== null) {
      clearTimeout(clockTimerId);
      clockTimerId = null;
    }
  }
  function scheduleClockTick() {
    clearClockTimer();
    if (document.hidden) {
      return;
    }
    const now = new Date();
    const delay = Math.max(1000, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50);
    clockTimerId = setTimeout(() => {
      updateClock();
      scheduleClockTick();
    }, delay);
  }

  window.addEventListener("unload", () => {
    clearClockTimer();
    clearTimeout(suggestionTimer);
    suggestionController.stop();
    Services.obs.removeObserver(obs, AyascellTheme.TOPIC);
    for (const p of WATCHED_PREFS) {
      Services.prefs.removeObserver(p, obs);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearClockTimer();
      clearTimeout(suggestionTimer);
      suggestionController.stop();
      suggestionSeq++;
      hideSuggestions();
      document.documentElement.setAttribute("data-ay-sleeping", "true");
      document.documentElement.style.removeProperty("--nt-wallpaper");
      const drawer = $("nt-drawer");
      if (drawer && !drawer.hidden) {
        drawer.hidden = true;
      }
      const modal = $("nt-shortcut-modal");
      if (modal?.open) {
        modal.close();
      }
      for (const img of document.querySelectorAll(".nt-tile-favicon")) {
        img.removeAttribute("src");
      }
    } else {
      document.documentElement.removeAttribute("data-ay-sleeping");
      applyTheme();
      updateClock();
      renderShortcuts();
      scheduleClockTick();
    }
  });

  applyStrings();
  applyTheme();
  updateClock();
  renderShortcuts();
  scheduleClockTick();
})();
