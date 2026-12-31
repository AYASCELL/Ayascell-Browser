/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * AYASCELL Protected Memory Saver Controller
 * - Uses Mozilla's native gBrowser.discardBrowser() & TabUnloader safety checks.
 * - NEVER sleeps/unloads active tabs, Split View panes, pinned tabs, audio/video
 *   tabs, Picture-in-Picture tabs, or WebRTC voice/video calls (Discord, Meet,
 *   Zoom, WhatsApp — even while muted via hasActivePeerConnections()).
 * - Automatically removes untouched blank New Tab placeholders from inactive
 *   Workspaces so empty Workspaces consume 0 open tabs & 0 MB RAM.
 * - Periodically unloads idle hidden Quick Apps only when completely unprotected.
 */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AyascellI18n: "resource:///modules/ayascell/AyascellI18n.sys.mjs",
  SessionStore: "resource:///modules/sessionstore/SessionStore.sys.mjs",
  webrtcUI: "resource:///modules/webrtcUI.sys.mjs",
});

export const PREF_ENABLED = "ayascell.memorySaver.enabled";
export const PREF_TIMEOUT_MIN = "ayascell.memorySaver.timeoutMin";
export const PREF_QA_UNLOAD_MIN = "ayascell.quickapp.idleUnloadMin";

const HOME_HIBERNATE_KEY = "ayascell-home-hibernated";
const HOME_HIBERNATE_ATTR = "ay-home-hibernated";
const HOME_ICON_URI = "chrome://branding/content/icon32.png";
const HOME_SLEEP_DELAY_MS = 350;
const SWEEP_INTERVAL_MS = 60_000;
const MAX_TABS_PER_SWEEP = 5;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

class AyascellMemorySaverController {
  constructor(win, ayWin) {
    this.win = win;
    this.ayWin = ayWin;
    this.gBrowser = win.gBrowser;
    this._timerId = null;
    this._homeSleepTimers = new Map();
    this._sweeping = false;
    this._init();
  }

  _init() {
    this._timerId = this.win.setInterval(() => {
      this.sweep().catch(ex => {
        console.warn("AYASCELL MemorySaver: sweep error:", ex);
      });
    }, SWEEP_INTERVAL_MS);
  }

  isEnabled() {
    return Services.prefs.getBoolPref(PREF_ENABLED, true);
  }

  getTimeoutMs() {
    const min = Services.prefs.getIntPref(PREF_TIMEOUT_MIN, 15);
    return clamp(Number.isFinite(min) ? min : 15, 1, 1440) * 60_000;
  }

  getQuickAppIdleUnloadMs() {
    const min = Services.prefs.getIntPref(PREF_QA_UNLOAD_MIN, 20);
    return clamp(Number.isFinite(min) ? min : 20, 1, 1440) * 60_000;
  }

  /**
   * Mirrors Mozilla TabUnloader.sys.mjs safety checks so audio, video, PiP,
   * and WebRTC calls (including muted Discord voice channels) are never cut.
   */
  isBrowserProtected(browser, tab = null) {
    if (tab) {
      if (
        tab.selected ||
        tab.pinned ||
        tab.closing ||
        tab.splitview ||
        tab.undiscardable ||
        tab.hasAttribute("busy") ||
        tab.soundPlaying ||
        tab.pictureinpicture
      ) {
        return true;
      }
    }
    if (!browser || browser.mDestroyed || !browser.isConnected) {
      return true;
    }
    try {
      if (browser.audioPlaying) {
        return true;
      }
      if (lazy.webrtcUI.browserHasStreams(browser)) {
        return true;
      }
      if (browser.browsingContext?.currentWindowGlobal?.hasActivePeerConnections?.()) {
        return true;
      }
    } catch {
      // Fail safe: protect if media/WebRTC state cannot be checked cleanly.
      return true;
    }
    return false;
  }

  isHomeHibernated(tab) {
    return Boolean(tab?.hasAttribute?.(HOME_HIBERNATE_ATTR));
  }

  cancelHomeSleep(tab) {
    const id = this._homeSleepTimers.get(tab);
    if (id !== undefined) {
      this.win.clearTimeout(id);
      this._homeSleepTimers.delete(tab);
    }
  }

  isBlankNewTab(tab, { allowGrouped = false } = {}) {
    if (
      !tab ||
      tab.closing ||
      tab.selected ||
      tab.pinned ||
      tab.splitview ||
      (!allowGrouped && tab.group)
    ) {
      return false;
    }
    if (tab.hasAttribute(HOME_HIBERNATE_ATTR)) {
      return true;
    }
    const b = tab.linkedBrowser;
    if (!b || b.mDestroyed) {
      return false;
    }
    const spec = b.currentURI?.spec || "";
    if (spec.startsWith("chrome://ayascell/content/welcome/")) {
      return false;
    }
    const isNewTab =
      spec === "about:newtab" ||
      spec === "about:home" ||
      spec.startsWith("chrome://ayascell/content/newtab/");
    if (!isNewTab) {
      return false;
    }
    return !b.canGoBack && !b.canGoForward;
  }

  scheduleHomeSleep(tab, delayMs = HOME_SLEEP_DELAY_MS) {
    if (
      !this.isEnabled() ||
      !tab ||
      tab.closing ||
      tab.selected ||
      tab.pinned ||
      tab.splitview ||
      tab.hasAttribute(HOME_HIBERNATE_ATTR)
    ) {
      return;
    }
    if (!this.isBlankNewTab(tab, { allowGrouped: true })) {
      return;
    }
    this.cancelHomeSleep(tab);
    const id = this.win.setTimeout(() => {
      this._homeSleepTimers.delete(tab);
      this.hibernateHomeTab(tab);
    }, delayMs);
    this._homeSleepTimers.set(tab, id);
  }

  hibernateHomeTab(tab) {
    if (
      !this.isEnabled() ||
      !tab ||
      tab.closing ||
      tab.selected ||
      tab.pinned ||
      tab.splitview ||
      tab.hasAttribute(HOME_HIBERNATE_ATTR)
    ) {
      return false;
    }
    if (!this.isBlankNewTab(tab, { allowGrouped: true })) {
      return false;
    }
    const b = tab.linkedBrowser;
    if (!b || b.mDestroyed || !b.isConnected) {
      return false;
    }
    try {
      tab.setAttribute(HOME_HIBERNATE_ATTR, "true");
      try {
        lazy.SessionStore.setCustomTabValue(tab, HOME_HIBERNATE_KEY, "1");
      } catch {}
      try {
        b.docShellIsActive = false;
      } catch {}
      b.loadURI(Services.io.newURI("about:blank"), {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        loadFlags: Ci.nsIWebNavigation.LOAD_FLAGS_REPLACE_HISTORY,
      });
      const restoreChrome = () => {
        if (!tab || tab.closing || !tab.hasAttribute(HOME_HIBERNATE_ATTR)) {
          return;
        }
        try {
          tab.label = lazy.AyascellI18n.t("newTabInWs");
          this.gBrowser.setIcon(tab, HOME_ICON_URI);
        } catch {}
      };
      restoreChrome();
      this.win.setTimeout(restoreChrome, 60);
      this.ayWin?.renderWorkspaces?.();
      return true;
    } catch (ex) {
      tab.removeAttribute(HOME_HIBERNATE_ATTR);
      try {
        lazy.SessionStore.deleteCustomTabValue(tab, HOME_HIBERNATE_KEY);
      } catch {}
      console.warn("AYASCELL MemorySaver: hibernateHomeTab error:", ex);
      return false;
    }
  }

  wakeHomeTab(tab) {
    if (!tab) {
      return false;
    }
    this.cancelHomeSleep(tab);
    let stored = false;
    try {
      stored =
        lazy.SessionStore.getCustomTabValue(tab, HOME_HIBERNATE_KEY) === "1";
    } catch {}
    const hadAttr = tab.hasAttribute(HOME_HIBERNATE_ATTR);
    if (!hadAttr && !stored) {
      return false;
    }
    tab.removeAttribute(HOME_HIBERNATE_ATTR);
    try {
      lazy.SessionStore.deleteCustomTabValue(tab, HOME_HIBERNATE_KEY);
    } catch {}
    const b = tab.linkedBrowser;
    if (b && !b.mDestroyed) {
      try {
        b.docShellIsActive = true;
      } catch {}
      try {
        if (b.currentURI?.spec === "about:blank") {
          b.loadURI(Services.io.newURI("about:newtab"), {
            triggeringPrincipal:
              Services.scriptSecurityManager.getSystemPrincipal(),
            loadFlags: Ci.nsIWebNavigation.LOAD_FLAGS_REPLACE_HISTORY,
          });
        }
      } catch (ex) {
        console.warn("AYASCELL MemorySaver: wakeHomeTab loadURI error:", ex);
      }
    }
    this.ayWin?.renderWorkspaces?.();
    return true;
  }

  onTabSelected(newTab, prevTab) {
    if (newTab) {
      this.wakeHomeTab(newTab);
      if (newTab.splitview?.tabs) {
        for (const st of newTab.splitview.tabs) {
          this.wakeHomeTab(st);
        }
      }
    }
    if (prevTab && prevTab !== newTab) {
      this.scheduleHomeSleep(prevTab);
    }
  }

  async sleepTab(tab, { force = false } = {}) {
    if (!this.gBrowser || !tab || tab.closing || tab.selected || tab.splitview) {
      return false;
    }
    const browser = tab.linkedBrowser;
    if (!browser || !browser.isRemoteBrowser || tab.hasAttribute("pending")) {
      return false;
    }
    if (!force && this.isBrowserProtected(browser, tab)) {
      return false;
    }
    try {
      await this.gBrowser.prepareDiscardBrowser(tab);
      if (tab.closing || tab.selected || tab.splitview) {
        return false;
      }
      if (!force && this.isBrowserProtected(tab.linkedBrowser, tab)) {
        return false;
      }
      const ok = this.gBrowser.discardBrowser(tab, force);
      if (ok) {
        this.ayWin?.renderWorkspaces?.();
      }
      return Boolean(ok);
    } catch (ex) {
      console.warn("AYASCELL MemorySaver: sleepTab error:", ex);
      return false;
    }
  }

  onWorkspaceSwitched(prevWsId) {
    if (!this.isEnabled() || !prevWsId || !this.gBrowser) {
      return;
    }
    const prevTabs = this.ayWin?._tabsForWorkspace?.(prevWsId) || [];
    let removedAny = false;
    for (const tab of [...prevTabs]) {
      if (this.gBrowser.tabs.length <= 1) {
        break;
      }
      if (this.isBlankNewTab(tab)) {
        try {
          this.gBrowser.removeTab(tab, { animate: false });
          removedAny = true;
        } catch {}
        continue;
      }
      const b = tab.linkedBrowser;
      if (b && !b.mDestroyed && !this.isBrowserProtected(b, tab)) {
        try {
          b.docShellIsActive = false;
          if (b.frameLoader?.remoteTab) {
            b.frameLoader.remoteTab.priorityHint = false;
          }
        } catch {}
      }
    }
    if (removedAny) {
      this.ayWin?.renderWorkspaces?.();
    }
  }

  async sweep() {
    if (this._sweeping || !this.isEnabled() || !this.gBrowser?.tabs) {
      return;
    }
    this._sweeping = true;
    try {
      const now = Date.now();
      const timeoutMs = this.getTimeoutMs();
      let slept = 0;

      for (const tab of [...this.gBrowser.tabs]) {
        if (slept >= MAX_TABS_PER_SWEEP) {
          break;
        }
        if (
          tab.closing ||
          tab.hasAttribute("pending") ||
          !tab.linkedBrowser?.isRemoteBrowser
        ) {
          continue;
        }
        if (this.isBrowserProtected(tab.linkedBrowser, tab)) {
          continue;
        }
        const idleMs = now - (tab.lastAccessed || now);
        if (idleMs >= timeoutMs) {
          const ok = await this.sleepTab(tab);
          if (ok) {
            slept++;
          }
        }
      }

      const qaUnloadMs = this.getQuickAppIdleUnloadMs();
      this.ayWin?.unloadIdleQuickApps?.(qaUnloadMs, br =>
        this.isBrowserProtected(br, null)
      );
    } finally {
      this._sweeping = false;
    }
  }

  destroy() {
    if (this._timerId !== null) {
      this.win.clearInterval(this._timerId);
      this._timerId = null;
    }
    for (const id of this._homeSleepTimers.values()) {
      this.win.clearTimeout(id);
    }
    this._homeSleepTimers.clear();
  }
}

export const AyascellMemorySaver = {
  PREF_ENABLED,
  PREF_TIMEOUT_MIN,
  PREF_QA_UNLOAD_MIN,
  attach(win, ayWin) {
    return new AyascellMemorySaverController(win, ayWin);
  },
};
