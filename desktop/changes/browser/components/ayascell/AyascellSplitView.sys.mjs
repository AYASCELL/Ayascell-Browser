/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * AYASCELL Multi-Pane Grid Split View (2 to 5 simultaneous panes)
 * - Zero upstream Firefox patches (hooks window.gBrowser.tabpanels instance).
 * - Windows 11 Snap-style visual layout picker (12 layouts across 2–5 panes).
 * - Non-intrusive top-edge micro-handle that expands on hover to reveal:
 *     6-dot drag grip + pane # + title | detach single pane | close tab.
 * - Real drag-to-swap feel with floating ghost card + smooth FLIP swap animation.
 * - Interactive grid resize splitters on ALL 12 layouts (incl. 5-pane grids).
 * - Keeps all non-selected split panes warmed in AsyncTabSwitcher.
 * - Clean single-pane detach (re-wraps remaining N-1 panes without stale #tabs).
 */

const HTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";

export const MAX_PANES = 5;

export const SPLIT_LAYOUTS = [
  // 2 panes
  {
    id: "cols-2",
    count: 2,
    labelKey: "svCols2",
    rects: [
      [2, 2, 46, 96],
      [52, 2, 46, 96],
    ],
  },
  {
    id: "rows-2",
    count: 2,
    labelKey: "svRows2",
    rects: [
      [2, 2, 96, 46],
      [2, 52, 96, 46],
    ],
  },
  // 3 panes
  {
    id: "top-1-bottom-2",
    count: 3,
    labelKey: "svTop1Bot2",
    rects: [
      [2, 2, 96, 46],
      [2, 52, 46, 46],
      [52, 52, 46, 46],
    ],
  },
  {
    id: "left-1-right-2",
    count: 3,
    labelKey: "svLeft1Right2",
    rects: [
      [2, 2, 46, 96],
      [52, 2, 46, 46],
      [52, 52, 46, 46],
    ],
  },
  {
    id: "cols-3",
    count: 3,
    labelKey: "svCols3",
    rects: [
      [2, 2, 30, 96],
      [35, 2, 30, 96],
      [68, 2, 30, 96],
    ],
  },
  {
    id: "right-1-left-2",
    count: 3,
    labelKey: "svRight1Left2",
    rects: [
      [2, 2, 46, 46],
      [52, 2, 46, 96],
      [2, 52, 46, 46],
    ],
  },
  {
    id: "bottom-1-top-2",
    count: 3,
    labelKey: "svBot1Top2",
    rects: [
      [2, 2, 46, 46],
      [52, 2, 46, 46],
      [2, 52, 96, 46],
    ],
  },
  // 4 panes
  {
    id: "grid-2x2",
    count: 4,
    labelKey: "svGrid2x2",
    rects: [
      [2, 2, 46, 46],
      [52, 2, 46, 46],
      [2, 52, 46, 46],
      [52, 52, 46, 46],
    ],
  },
  {
    id: "top-1-bottom-3",
    count: 4,
    labelKey: "svTop1Bot3",
    rects: [
      [2, 2, 96, 46],
      [2, 52, 30, 46],
      [35, 52, 30, 46],
      [68, 52, 30, 46],
    ],
  },
  {
    id: "cols-4",
    count: 4,
    labelKey: "svCols4",
    rects: [
      [2, 2, 22, 96],
      [27, 2, 22, 96],
      [52, 2, 22, 96],
      [77, 2, 21, 96],
    ],
  },
  // 5 panes
  {
    id: "grid-5-top2-bot3",
    count: 5,
    labelKey: "svGrid5",
    rects: [
      [2, 2, 46, 46],
      [52, 2, 46, 46],
      [2, 52, 30, 46],
      [35, 52, 30, 46],
      [68, 52, 30, 46],
    ],
  },
  {
    id: "cols-5",
    count: 5,
    labelKey: "svCols5",
    rects: [
      [2, 2, 17.5, 96],
      [21.6, 2, 17.5, 96],
      [41.2, 2, 17.5, 96],
      [60.8, 2, 17.5, 96],
      [80.4, 2, 17.6, 96],
    ],
  },
];

const DEFAULT_LAYOUT_BY_COUNT = {
  2: "cols-2",
  3: "top-1-bottom-2",
  4: "grid-2x2",
  5: "grid-5-top2-bot3",
};

const DEFAULT_RATIOS = {
  "cols-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "rows-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "cols-3": { c1: 33.33, c2: 66.66, c3: 80, c4: 88, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "top-1-bottom-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "bottom-1-top-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "left-1-right-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "right-1-left-2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "grid-2x2": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "cols-4": { c1: 25, c2: 50, c3: 75, c4: 88, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "top-1-bottom-3": { c1: 33.33, c2: 66.66, c3: 80, c4: 88, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "grid-5-top2-bot3": { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
  "cols-5": { c1: 20, c2: 40, c3: 60, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 },
};

function h(doc, tag, attrs = {}, text = "") {
  const el = doc.createElementNS(HTML_NS, tag);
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

function makeSvg(doc, viewBox, width, height, shapes) {
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("aria-hidden", "true");
  for (const [tag, attrs] of shapes) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function reorderTabsInStrip(gBrowser, desiredTabs) {
  if (!desiredTabs || desiredTabs.length < 2) {
    return;
  }
  const sv = desiredTabs[0]?.splitview;
  if (sv && sv.tabs.length === desiredTabs.length) {
    gBrowser.handleTabMove(sv, () => {
      for (const tab of desiredTabs) {
        if (tab.parentElement === sv) {
          sv.appendChild(tab);
        }
      }
    });
  }
}

function patchWrapperReverseOnce(win) {
  const WrapperClass = win.customElements?.get("tab-split-view-wrapper");
  if (!WrapperClass || WrapperClass.prototype.__ayReversePatched) {
    return;
  }
  WrapperClass.prototype.__ayReversePatched = true;
  Object.defineProperty(WrapperClass.prototype, "reverseTabs", {
    configurable: true,
    writable: true,
    value(trigger = null) {
      const gBrowser = this.ownerGlobal?.gBrowser;
      if (!gBrowser) {
        return;
      }
      const tabs = this.tabs;
      if (tabs.length < 2) {
        return;
      }
      const ctrl = this.ownerGlobal?.AyascellWindow?._splitView || null;
      const beforeRects = ctrl?._capturePanelRects?.() || null;
      const reversed = [...tabs].reverse();
      reorderTabsInStrip(gBrowser, reversed);
      gBrowser.showSplitViewPanels(reversed);
      ctrl?._syncSplitViewUI?.(reversed.map(t => t.linkedPanel).filter(Boolean));
      if (beforeRects) {
        ctrl?._animateFlipSwap?.(beforeRects);
      }
      this.ownerGlobal?.AyascellWindow?.renderWorkspaces?.();
      if (trigger) {
        try {
          this.ownerGlobal.Glean?.splitview?.reverse?.record({ trigger });
        } catch {}
      }
    },
  });
}

class AyascellSplitViewController {
  constructor(win, ayWin) {
    this.win = win;
    this.doc = win.document;
    this.ayWin = ayWin;
    this.gBrowser = win.gBrowser;
    this.tabpanels = win.gBrowser?.tabpanels || this.doc.getElementById("tabbrowser-tabpanels");
    this.btn = this.doc.getElementById("ayascell-splitview-btn");
    this.popover = this.doc.getElementById("ayascell-splitview-popover");

    this.layoutBySplitId = new Map();
    this.ratiosBySplitId = new Map();
    this._inSetter = false;
    this._activeDragCleanup = null;
    this._warmTimers = [];
    this._listeners = [];
    this._origPanelsDesc = null;
    this._origSetActive = null;
    this._resizeObserver = null;
    this._panelClickBound = new WeakSet();
    this._flipTimers = new WeakMap();

    this._init();
  }

  t(key, vars = null) {
    return this.ayWin?.t ? this.ayWin.t(key, vars) : key;
  }

  _on(target, type, fn, opts = false) {
    if (!target) {
      return;
    }
    target.addEventListener(type, fn, opts);
    this._listeners.push([target, type, fn, opts]);
  }

  _init() {
    patchWrapperReverseOnce(this.win);
    this._hookTabpanels();
    this._bindEvents();
    this._syncNavbarButton();
    if (this.tabpanels && typeof this.win.ResizeObserver === "function") {
      this._resizeObserver = new this.win.ResizeObserver(() => {
        if (this.tabpanels?.getAttribute("data-ay-split") === "true") {
          const layoutId = this.tabpanels.getAttribute("data-ay-layout");
          if (layoutId === "grid-5-top2-bot3") {
            this._positionGrid5Resizers();
          }
        }
      });
      this._resizeObserver.observe(this.tabpanels);
    }
    if (this.gBrowser?.activeSplitView) {
      this._syncSplitViewUI(this.gBrowser.activeSplitView.tabs.map(t => t.linkedPanel));
    }
  }

  _hookTabpanels() {
    if (!this.tabpanels) {
      return;
    }
    const proto = Object.getPrototypeOf(this.tabpanels);
    const origDesc = Object.getOwnPropertyDescriptor(proto, "splitViewPanels");
    const origSetActive = proto.setSplitViewActive;

    if (origDesc?.set && origDesc?.get) {
      this._origPanelsDesc = origDesc;
      const self = this;
      Object.defineProperty(this.tabpanels, "splitViewPanels", {
        configurable: true,
        get() {
          return origDesc.get.call(this);
        },
        set(newPanels) {
          if (self._inSetter) {
            origDesc.set.call(this, newPanels);
            return;
          }
          self._inSetter = true;
          try {
            let ordered = Array.isArray(newPanels) ? [...newPanels] : [];
            const activeSv = self.gBrowser?.activeSplitView;
            if (activeSv && ordered.length >= 2) {
              const domPanels = activeSv.tabs
                .map(t => t.linkedPanel)
                .filter(Boolean);
              if (
                domPanels.length === ordered.length &&
                domPanels.every(id => ordered.includes(id))
              ) {
                ordered = domPanels;
              }
            }
            origDesc.set.call(this, ordered);
            if (ordered.length >= 2 && self.gBrowser?.selectedTab?.splitview) {
              self._syncSplitViewUI(ordered);
            } else {
              self._clearSplitViewUI();
            }
          } catch (ex) {
            console.error("AYASCELL SplitView: splitViewPanels hook error:", ex);
          } finally {
            self._inSetter = false;
          }
        },
      });
    }

    if (typeof origSetActive === "function") {
      this._origSetActive = origSetActive;
      const self = this;
      this.tabpanels.setSplitViewActive = function (updatedValue) {
        origSetActive.call(this, updatedValue);
        const sv = self.gBrowser?.activeSplitView;
        if (!updatedValue || !self.gBrowser?.selectedTab?.splitview || !sv || sv.tabs.length < 2) {
          self._clearSplitViewUI();
        } else {
          self._syncSplitViewUI(sv.tabs.map(t => t.linkedPanel).filter(Boolean));
        }
      };
    }
  }

  _bindEvents() {
    this._on(this.win, "TabSelect", () => {
      const sv = this.gBrowser?.activeSplitView;
      if (this.gBrowser?.selectedTab?.splitview && sv && sv.tabs.length >= 2) {
        const panels = sv.tabs.map(t => t.linkedPanel).filter(Boolean);
        this._syncSplitViewUI(panels);
        this._scheduleWarm(panels);
      } else {
        this._clearSplitViewUI();
      }
      this._syncNavbarButton();
    });

    this._on(this.win, "TabSplitViewActivate", ev => {
      const sv = ev.detail?.splitview || this.gBrowser?.activeSplitView;
      if (sv && sv.tabs.length >= 2) {
        const panels = sv.tabs.map(t => t.linkedPanel).filter(Boolean);
        this._syncSplitViewUI(panels);
        this._scheduleWarm(panels);
      }
      this._syncNavbarButton();
      this.ayWin?.renderWorkspaces?.();
    });

    this._on(this.win, "TabSplitViewDeactivate", () => {
      if (!this.gBrowser?.selectedTab?.splitview) {
        this._clearSplitViewUI();
      }
      this._syncNavbarButton();
      this.ayWin?.renderWorkspaces?.();
    });

    this._on(this.win, "SplitViewTabChange", ev => {
      const sv = this.gBrowser?.activeSplitView;
      if (sv && ev.target === sv && sv.tabs.length >= 2 && this.gBrowser?.selectedTab?.splitview) {
        const panels = sv.tabs.map(t => t.linkedPanel).filter(Boolean);
        this._syncSplitViewUI(panels);
        this._scheduleWarm(panels);
      }
      this._syncNavbarButton();
      this.ayWin?.renderWorkspaces?.();
    });

    this._on(this.win, "TabAttrModified", ev => {
      if (
        !ev.detail?.changed?.includes("label") &&
        !ev.detail?.changed?.includes("image")
      ) {
        return;
      }
      const tab = ev.target;
      if (tab?.splitview && tab.splitview === this.gBrowser?.activeSplitView) {
        this._updateHandleTitle(tab);
      }
    });

    this._on(this.win, "TabClose", () => {
      this.win.setTimeout(() => {
        const sv = this.gBrowser?.activeSplitView;
        const liveTabs = sv ? sv.tabs.filter(t => !t.closing) : [];
        if (sv && liveTabs.length >= 2 && this.gBrowser?.selectedTab?.splitview) {
          this._syncSplitViewUI(liveTabs.map(t => t.linkedPanel).filter(Boolean));
        } else if (!this.gBrowser?.selectedTab?.splitview || liveTabs.length < 2) {
          this._clearSplitViewUI();
        }
        this._syncNavbarButton();
        this.ayWin?.renderWorkspaces?.();
      }, 40);
    });

    // Enhance native #tabContextMenu to support 2–5 tabs + Add/Remove Split + Snap Layouts
    const tabCtx = this.doc.getElementById("tabContextMenu");
    this._on(tabCtx, "popupshowing", ev => {
      if (ev.target !== tabCtx) {
        return;
      }
      this._enhanceTabContextMenu(tabCtx);
    });

    // Intercept #context_moveTabToSplitView when > 2 tabs are selected
    this._on(
      this.win,
      "command",
      ev => {
        const tgt = ev.target;
        if (
          tgt?.id === "context_moveTabToSplitView" ||
          tgt?.id === "cmd_moveTabToSplitView"
        ) {
          const ctxTabs = this.win.TabContextMenu?.contextTabs || [];
          if (ctxTabs.length > 2 && ctxTabs.length <= MAX_PANES) {
            const valid = ctxTabs.filter(
              t => !t.pinned && !t.splitview && !t.hasAttribute("customizemode")
            );
            if (valid.length >= 2) {
              ev.preventDefault();
              ev.stopPropagation();
              const sv = this.gBrowser.addTabSplitView(valid);
              if (sv) {
                const layout = DEFAULT_LAYOUT_BY_COUNT[valid.length] || "cols-2";
                this.layoutBySplitId.set(sv.splitViewId, layout);
                this.gBrowser.selectedTab = valid[0];
                this.gBrowser.showSplitViewPanels(sv.tabs);
                this.ayWin?.renderWorkspaces?.();
              }
            }
          }
        }
      },
      true
    );

    // Enhance native #split-view-menu (footer / urlbar)
    const svMenu = this.doc.getElementById("split-view-menu");
    this._on(svMenu, "popupshowing", () => this._enhanceNativeSplitMenu(svMenu));
  }

  _enhanceTabContextMenu(tabCtx) {
    const ctxTab = this.win.TabContextMenu?.contextTab || null;
    const ctxTabs = this.win.TabContextMenu?.contextTabs || [];
    const activeSv = this.gBrowser?.activeSplitView;
    const clickedSv = ctxTab?.splitview || ctxTabs.find(t => t.splitview)?.splitview || null;
    const moveItem = this.doc.getElementById("context_moveTabToSplitView");
    const sepItem = this.doc.getElementById("context_separateSplitView");
    const hasSplitTab = Boolean(clickedSv);

    if (
      moveItem &&
      !hasSplitTab &&
      ctxTabs.length >= 2 &&
      ctxTabs.length <= MAX_PANES
    ) {
      const blocked = ctxTabs.some(
        t => t.pinned || t.hasAttribute("customizemode")
      );
      if (!blocked) {
        moveItem.hidden = false;
        moveItem.disabled = false;
      }
    }

    // Add NEW tab directly into clicked Split View
    let newInSplitItem = this.doc.getElementById("ayascell-ctx-new-tab-in-split");
    const canNewInSplit = Boolean(clickedSv && clickedSv.tabs.length < MAX_PANES);
    if (canNewInSplit) {
      if (!newInSplitItem) {
        newInSplitItem = this.doc.createXULElement("menuitem");
        newInSplitItem.id = "ayascell-ctx-new-tab-in-split";
        newInSplitItem.addEventListener("command", () => {
          const t = this.win.TabContextMenu?.contextTab;
          const sv = t?.splitview || this.gBrowser?.activeSplitView;
          if (sv && sv.tabs.length < MAX_PANES) {
            this.addPane(null, sv);
          }
        });
        const anchor = sepItem || moveItem;
        if (anchor) {
          anchor.before(newInSplitItem);
        } else {
          tabCtx.appendChild(newInSplitItem);
        }
      }
      newInSplitItem.setAttribute("label", `+ ${this.t("splitViewNewTabInSplit")}`);
      newInSplitItem.hidden = false;
    } else if (newInSplitItem) {
      newInSplitItem.hidden = true;
    }

    // Detach ONLY the clicked tab when split view has >= 3 panes
    let removeOneItem = this.doc.getElementById("ayascell-ctx-remove-from-split");
    const canRemoveOne = Boolean(clickedSv && ctxTab?.splitview && clickedSv.tabs.length >= 3);
    if (canRemoveOne) {
      if (!removeOneItem) {
        removeOneItem = this.doc.createXULElement("menuitem");
        removeOneItem.id = "ayascell-ctx-remove-from-split";
        removeOneItem.addEventListener("command", () => {
          const t = this.win.TabContextMenu?.contextTab;
          if (t?.splitview) {
            this.removePane(t);
          }
        });
        if (sepItem) {
          sepItem.before(removeOneItem);
        } else {
          tabCtx.appendChild(removeOneItem);
        }
      }
      removeOneItem.setAttribute("label", this.t("splitViewRemoveThisPane"));
      removeOneItem.hidden = false;
    } else if (removeOneItem) {
      removeOneItem.hidden = true;
    }

    // Add selected non-split tab(s) to active Split View
    let addItem = this.doc.getElementById("ayascell-ctx-add-to-split");
    const addable = activeSv
      ? ctxTabs.filter(
          t => !t.splitview && !t.pinned && !t.hasAttribute("customizemode")
        )
      : [];
    const canAdd =
      Boolean(activeSv) &&
      activeSv.tabs.length < MAX_PANES &&
      addable.length > 0;

    if (canAdd) {
      if (!addItem) {
        addItem = this.doc.createXULElement("menuitem");
        addItem.id = "ayascell-ctx-add-to-split";
        addItem.addEventListener("command", () => {
          const sv = this.gBrowser?.activeSplitView;
          const tabs = (this.win.TabContextMenu?.contextTabs || []).filter(
            t => !t.splitview && !t.pinned && !t.hasAttribute("customizemode")
          );
          if (!sv || tabs.length === 0) {
            return;
          }
          const room = MAX_PANES - sv.tabs.length;
          if (room <= 0) {
            return;
          }
          sv.addTabs(tabs.slice(0, room));
          const nextTabs = [...sv.tabs];
          this.layoutBySplitId.set(
            sv.splitViewId,
            DEFAULT_LAYOUT_BY_COUNT[nextTabs.length] || "cols-5"
          );
          this.gBrowser.selectedTab = tabs[0];
          this.gBrowser.showSplitViewPanels(nextTabs);
          this._syncSplitViewUI(nextTabs.map(t => t.linkedPanel).filter(Boolean));
          this.ayWin?.renderWorkspaces?.();
        });
        const anchor = moveItem || sepItem;
        if (anchor) {
          anchor.after(addItem);
        } else {
          tabCtx.appendChild(addItem);
        }
      }
      addItem.setAttribute("label", this.t("splitViewAddToActive"));
      addItem.hidden = false;
    } else if (addItem) {
      addItem.hidden = true;
    }

    // Snap Layouts trigger
    let snapItem = this.doc.getElementById("ayascell-ctx-snap-layouts");
    if (!snapItem) {
      snapItem = this.doc.createXULElement("menuitem");
      snapItem.id = "ayascell-ctx-snap-layouts";
      snapItem.addEventListener("command", () => {
        const t = this.win.TabContextMenu?.contextTab;
        if (t?.splitview) {
          this.gBrowser.selectedTab = t;
        }
        this.openPopover();
      });
      const anchor = addItem || sepItem || moveItem;
      if (anchor) {
        anchor.after(snapItem);
      } else {
        tabCtx.appendChild(snapItem);
      }
    }
    snapItem.setAttribute("label", this.t("splitViewOpenLayoutMenu"));
    snapItem.hidden = false;
  }

  _enhanceNativeSplitMenu(menu) {
    if (!menu) {
      return;
    }
    for (const old of menu.querySelectorAll(".ay-sv-menu-item")) {
      old.remove();
    }
    const sv = this.gBrowser?.activeSplitView;
    const anchor = menu.firstElementChild;
    if (sv && sv.tabs.length < MAX_PANES) {
      const addMi = this.doc.createXULElement("menuitem");
      addMi.className = "ay-sv-menu-item";
      addMi.setAttribute("label", `+ ${this.t("splitViewAddPane")}`);
      addMi.addEventListener("command", () => this.addPane(null, sv));
      if (anchor) {
        anchor.before(addMi);
      } else {
        menu.appendChild(addMi);
      }
    }
    const snapMi = this.doc.createXULElement("menuitem");
    snapMi.className = "ay-sv-menu-item";
    snapMi.setAttribute("label", this.t("splitViewOpenLayoutMenu"));
    snapMi.addEventListener("command", () => this.openPopover());
    if (anchor) {
      anchor.before(snapMi);
    } else {
      menu.appendChild(snapMi);
    }
  }

  _findTabByPanelId(panelId) {
    if (!panelId || !this.gBrowser?.tabs) {
      return null;
    }
    for (const t of this.gBrowser.tabs) {
      if (t.linkedPanel === panelId) {
        return t;
      }
    }
    return null;
  }

  _effectiveLayout(sv, count) {
    const saved = sv ? this.layoutBySplitId.get(sv.splitViewId) : null;
    if (saved) {
      const found = SPLIT_LAYOUTS.find(l => l.id === saved);
      if (found && found.count === count) {
        return saved;
      }
    }
    return DEFAULT_LAYOUT_BY_COUNT[count] || (count >= 5 ? "cols-5" : "cols-2");
  }

  _getRatios(sv, layoutId) {
    const key = sv?.splitViewId;
    if (key !== undefined && this.ratiosBySplitId.has(key)) {
      const entry = this.ratiosBySplitId.get(key);
      if (entry.layoutId === layoutId) {
        return entry;
      }
    }
    const base =
      DEFAULT_RATIOS[layoutId] ||
      { c1: 50, c2: 66.66, c3: 75, c4: 80, r1: 50, t1: 50, b1: 33.33, b2: 66.66 };
    return { layoutId, ...base };
  }

  _clearInlineGridStyles() {
    if (!this.tabpanels) {
      return;
    }
    this.tabpanels.style.removeProperty("grid-template-columns");
    this.tabpanels.style.removeProperty("grid-template-rows");
    for (const p of this.tabpanels.querySelectorAll(".split-view-panel")) {
      p.style.removeProperty("grid-column");
      p.style.removeProperty("grid-row");
    }
  }

  _applyGrid5Tracks(ratios) {
    if (!this.tabpanels) {
      return;
    }
    const rawCuts = [0, ratios.t1, ratios.b1, ratios.b2, 100].sort((a, b) => a - b);
    const cuts = [];
    for (const c of rawCuts) {
      if (cuts.length === 0 || Math.abs(c - cuts[cuts.length - 1]) > 0.15) {
        cuts.push(c);
      }
    }
    if (cuts[cuts.length - 1] !== 100) {
      cuts[cuts.length - 1] = 100;
    }
    const widths = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      widths.push(Math.max(0.2, cuts[i + 1] - cuts[i]));
    }
    this.tabpanels.style.gridTemplateColumns = widths
      .map(w => `minmax(0, ${w.toFixed(3)}fr)`)
      .join(" ");

    const findLine = pct => {
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < cuts.length; i++) {
        const d = Math.abs(cuts[i] - pct);
        if (d < bestDiff) {
          bestDiff = d;
          bestIdx = i;
        }
      }
      return bestIdx + 1;
    };

    const endLine = cuts.length;
    const t1Line = Math.max(2, Math.min(endLine - 1, findLine(ratios.t1)));
    const b1Line = Math.max(2, Math.min(endLine - 1, findLine(ratios.b1)));
    const b2Line = Math.max(b1Line + 1 <= endLine - 1 ? b1Line + 1 : b1Line, Math.min(endLine - 1, findLine(ratios.b2)));

    const spans = {
      0: `1 / ${t1Line}`,
      1: `${t1Line} / ${endLine}`,
      2: `1 / ${b1Line}`,
      3: `${b1Line} / ${b2Line}`,
      4: `${b2Line} / ${endLine}`,
    };
    for (const p of this.tabpanels.querySelectorAll(".split-view-panel")) {
      const col = p.getAttribute("column");
      if (col !== null && spans[col]) {
        p.style.gridColumn = spans[col];
      }
    }
    this._positionGrid5Resizers();
  }

  _positionGrid5Resizers() {
    if (!this.tabpanels) {
      return;
    }
    const box = this.tabpanels.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) {
      return;
    }
    const getPanelRect = idx => {
      const el = this.tabpanels.querySelector(`.split-view-panel[column="${idx}"]`);
      return el ? el.getBoundingClientRect() : null;
    };
    const r0 = getPanelRect(0);
    const r1 = getPanelRect(1);
    const r2 = getPanelRect(2);
    const r3 = getPanelRect(3);
    const r4 = getPanelRect(4);

    const rowBar = this.tabpanels.querySelector('.ay-split-resizer[data-resizer="r1"]');
    if (rowBar && r0 && r2) {
      const gapMidY = (r0.bottom + r2.top) / 2 - box.top;
      rowBar.style.top = `${Math.round(gapMidY - 5)}px`;
    }

    const t1Bar = this.tabpanels.querySelector('.ay-split-resizer[data-resizer="t1-top"]');
    if (t1Bar && r0 && r1) {
      const gapMidX = (r0.right + r1.left) / 2 - box.left;
      t1Bar.style.left = `${Math.round(gapMidX - 5)}px`;
      t1Bar.style.top = `${Math.round(r0.top - box.top)}px`;
      t1Bar.style.bottom = `${Math.round(box.bottom - r0.bottom)}px`;
    }

    const b1Bar = this.tabpanels.querySelector('.ay-split-resizer[data-resizer="b1-bot"]');
    if (b1Bar && r2 && r3) {
      const gapMidX = (r2.right + r3.left) / 2 - box.left;
      b1Bar.style.left = `${Math.round(gapMidX - 5)}px`;
      b1Bar.style.top = `${Math.round(r2.top - box.top)}px`;
      b1Bar.style.bottom = `${Math.round(box.bottom - r2.bottom)}px`;
    }

    const b2Bar = this.tabpanels.querySelector('.ay-split-resizer[data-resizer="b2-bot"]');
    if (b2Bar && r3 && r4) {
      const gapMidX = (r3.right + r4.left) / 2 - box.left;
      b2Bar.style.left = `${Math.round(gapMidX - 5)}px`;
      b2Bar.style.top = `${Math.round(r3.top - box.top)}px`;
      b2Bar.style.bottom = `${Math.round(box.bottom - r3.bottom)}px`;
    }
  }

  _applyRatioVars(ratios, layoutId = null) {
    if (!this.tabpanels) {
      return;
    }
    const activeLayout = layoutId || ratios.layoutId || this.tabpanels.getAttribute("data-ay-layout");
    const s = this.tabpanels.style;
    s.setProperty("--ay-sv-c1", `${ratios.c1}%`);
    s.setProperty("--ay-sv-c2", `${ratios.c2}%`);
    s.setProperty("--ay-sv-c3", `${ratios.c3}%`);
    s.setProperty("--ay-sv-c4", `${ratios.c4}%`);
    s.setProperty("--ay-sv-r1", `${ratios.r1}%`);
    s.setProperty("--ay-sv-c1-f", String(ratios.c1 / 100));
    s.setProperty("--ay-sv-c2-f", String(ratios.c2 / 100));
    s.setProperty("--ay-sv-c3-f", String(ratios.c3 / 100));
    s.setProperty("--ay-sv-c4-f", String(ratios.c4 / 100));
    s.setProperty("--ay-sv-r1-f", String(ratios.r1 / 100));

    // Proportional fr tracks prevent overflow with gap/padding.
    s.setProperty("--ay-sv-f1", `${ratios.c1}fr`);
    s.setProperty("--ay-sv-f2", `${Math.max(10, 100 - ratios.c1)}fr`);
    s.setProperty("--ay-sv-r1f", `${ratios.r1}fr`);
    s.setProperty("--ay-sv-r2f", `${Math.max(10, 100 - ratios.r1)}fr`);
    s.setProperty("--ay-sv-3f1", `${ratios.c1}fr`);
    s.setProperty("--ay-sv-3f2", `${Math.max(10, ratios.c2 - ratios.c1)}fr`);
    s.setProperty("--ay-sv-3f3", `${Math.max(10, 100 - ratios.c2)}fr`);
    s.setProperty("--ay-sv-4f1", `${ratios.c1}fr`);
    s.setProperty("--ay-sv-4f2", `${Math.max(10, ratios.c2 - ratios.c1)}fr`);
    s.setProperty("--ay-sv-4f3", `${Math.max(10, ratios.c3 - ratios.c2)}fr`);
    s.setProperty("--ay-sv-4f4", `${Math.max(10, 100 - ratios.c3)}fr`);
    s.setProperty("--ay-sv-5f1", `${ratios.c1}fr`);
    s.setProperty("--ay-sv-5f2", `${Math.max(8, ratios.c2 - ratios.c1)}fr`);
    s.setProperty("--ay-sv-5f3", `${Math.max(8, ratios.c3 - ratios.c2)}fr`);
    s.setProperty("--ay-sv-5f4", `${Math.max(8, ratios.c4 - ratios.c3)}fr`);
    s.setProperty("--ay-sv-5f5", `${Math.max(8, 100 - ratios.c4)}fr`);

    if (activeLayout === "grid-5-top2-bot3") {
      this._applyGrid5Tracks(ratios);
    } else {
      this._clearInlineGridStyles();
    }
  }

  _clearRatioVars() {
    if (!this.tabpanels) {
      return;
    }
    this._clearInlineGridStyles();
    const s = this.tabpanels.style;
    for (const v of [
      "--ay-sv-c1", "--ay-sv-c2", "--ay-sv-c3", "--ay-sv-c4", "--ay-sv-r1",
      "--ay-sv-c1-f", "--ay-sv-c2-f", "--ay-sv-c3-f", "--ay-sv-c4-f", "--ay-sv-r1-f",
      "--ay-sv-f1", "--ay-sv-f2", "--ay-sv-r1f", "--ay-sv-r2f",
      "--ay-sv-3f1", "--ay-sv-3f2", "--ay-sv-3f3",
      "--ay-sv-4f1", "--ay-sv-4f2", "--ay-sv-4f3", "--ay-sv-4f4",
      "--ay-sv-5f1", "--ay-sv-5f2", "--ay-sv-5f3", "--ay-sv-5f4", "--ay-sv-5f5",
    ]) {
      s.removeProperty(v);
    }
  }

  _warmPanels(panelIds) {
    const cache = this.gBrowser?._tabLayerCache;
    for (const pid of panelIds) {
      const tab = this._findTabByPanelId(pid);
      if (!tab) {
        continue;
      }
      this.ayWin?._memorySaver?.wakeHomeTab?.(tab);
      if (Array.isArray(cache)) {
        for (let i = cache.length - 1; i >= 0; i--) {
          if (cache[i] === tab) {
            cache.splice(i, 1);
          }
        }
      }
      const b = tab.linkedBrowser;
      if (b && !b.mDestroyed) {
        try {
          b.preserveLayers?.(false);
          b.docShellIsActive = true;
          b.renderLayers = true;
          if (b.frameLoader?.remoteTab) {
            b.frameLoader.remoteTab.priorityHint = true;
          }
        } catch {}
      }
    }
  }

  _scheduleWarm(panelIds) {
    for (const id of this._warmTimers) {
      this.win.clearTimeout(id);
    }
    this._warmTimers = [
      this.win.setTimeout(() => this._warmPanels(panelIds), 80),
      this.win.setTimeout(() => this._warmPanels(panelIds), 260),
    ];
  }

  _ensurePanelFocusBinding(panelEl) {
    if (this._panelClickBound.has(panelEl)) {
      return;
    }
    this._panelClickBound.add(panelEl);
    panelEl.addEventListener(
      "mousedown",
      ev => {
        if (ev.target?.closest?.(".ay-split-edge-handle")) {
          return;
        }
        const tab = this._findTabByPanelId(panelEl.id);
        if (tab && tab.splitview && this.gBrowser.selectedTab !== tab) {
          this.gBrowser.selectedTab = tab;
        }
      },
      true
    );
  }

  _deactivateInactivePanel(panelEl) {
    if (!panelEl) {
      return;
    }
    const tab = this._findTabByPanelId(panelEl.id);
    if (tab && tab === this.gBrowser?.selectedTab) {
      return;
    }
    const b = tab?.linkedBrowser || panelEl.querySelector?.("browser");
    if (b && !b.mDestroyed) {
      try {
        b.docShellIsActive = false;
        if (b.frameLoader?.remoteTab) {
          b.frameLoader.remoteTab.priorityHint = false;
        }
      } catch {}
    }
  }

  _syncSplitViewUI(panelIds) {
    if (!this.tabpanels || !panelIds || panelIds.length < 2) {
      this._clearSplitViewUI();
      return;
    }
    const sv = this.gBrowser?.activeSplitView;
    const layoutId = this._effectiveLayout(sv, panelIds.length);
    const ratios = this._getRatios(sv, layoutId);
    const panelSet = new Set(panelIds);
    const selectedPanelId = this.gBrowser?.selectedTab?.linkedPanel || "";

    for (const child of [...this.tabpanels.children]) {
      if (child.classList?.contains("ay-split-resizer")) {
        continue;
      }
      const cid = child.id || "";
      if (panelSet.has(cid)) {
        const idx = panelIds.indexOf(cid);
        child.classList.add("split-view-panel", "split-view-panel-active");
        child.setAttribute("column", String(idx));
        child.removeAttribute("width");
        child.style.removeProperty("width");
        child.toggleAttribute("data-ay-active-pane", cid === selectedPanelId);
        this._ensurePanelFocusBinding(child);
        this._ensureEdgeHandle(child, idx, cid);
      } else {
        if (child.classList?.contains("split-view-panel")) {
          this._deactivateInactivePanel(child);
          child.classList.remove("split-view-panel", "split-view-panel-active");
          child.removeAttribute("column");
          child.removeAttribute("data-ay-active-pane");
          child.style.removeProperty("grid-column");
          child.style.removeProperty("grid-row");
        }
        child.querySelector?.(".ay-split-edge-handle")?.remove();
        child.querySelector?.(".ay-split-topbar")?.remove();
      }
    }

    this.tabpanels.setAttribute("data-ay-split", "true");
    this.tabpanels.setAttribute("data-ay-layout", layoutId);
    this._syncResizers(layoutId, sv);
    this._applyRatioVars(ratios, layoutId);
    if (layoutId === "grid-5-top2-bot3") {
      this.win.requestAnimationFrame(() => this._positionGrid5Resizers());
    }
    this._warmPanels(panelIds);
    this._syncNavbarButton();
    if (this.popover && !this.popover.hidden) {
      this.renderPopover();
    }
  }

  _clearSplitViewUI() {
    if (this._activeDragCleanup) {
      this._activeDragCleanup();
      this._activeDragCleanup = null;
    }
    if (!this.tabpanels) {
      return;
    }
    this.tabpanels.removeAttribute("data-ay-split");
    this.tabpanels.removeAttribute("data-ay-layout");
    this.tabpanels.removeAttribute("data-ay-dragging");
    this.tabpanels.removeAttribute("data-ay-resizing");
    this._clearRatioVars();
    for (const node of this.tabpanels.querySelectorAll(
      ".ay-split-resizer, .ay-split-edge-handle, .ay-split-topbar"
    )) {
      node.remove();
    }
    for (const p of this.tabpanels.querySelectorAll(
      "[data-ay-active-pane], [data-ay-drag-source], [data-ay-drop-target]"
    )) {
      this._deactivateInactivePanel(p);
      p.removeAttribute("data-ay-active-pane");
      p.removeAttribute("data-ay-drag-source");
      p.removeAttribute("data-ay-drop-target");
    }
    this._syncNavbarButton();
    if (this.popover && !this.popover.hidden) {
      this.renderPopover();
    }
  }

  _updateHandleTitle(tab) {
    const panel = this.doc.getElementById(tab.linkedPanel);
    const titleEl = panel?.querySelector(".ay-split-pane-title");
    if (titleEl) {
      titleEl.textContent = (tab.label || "Tab").slice(0, 22);
    }
  }

  _ensureEdgeHandle(panelEl, index, panelId) {
    const tab = this._findTabByPanelId(panelId);
    let handle = panelEl.querySelector(".ay-split-edge-handle");
    if (!handle) {
      // Remove any legacy floating topbar if present
      panelEl.querySelector(".ay-split-topbar")?.remove();

      handle = h(this.doc, "div", {
        class: "ay-split-edge-handle",
        title: this.t("splitViewHandlesTip"),
      });

      // Resting 3-dot micro pill (zero page content overlap)
      const dots = h(this.doc, "div", { class: "ay-split-edge-dots" });
      dots.appendChild(
        makeSvg(this.doc, "0 0 24 8", 22, 7, [
          ["circle", { cx: "5", cy: "4", r: "1.7", fill: "currentColor" }],
          ["circle", { cx: "12", cy: "4", r: "1.7", fill: "currentColor" }],
          ["circle", { cx: "19", cy: "4", r: "1.7", fill: "currentColor" }],
        ])
      );

      // Expanded toolbar revealed smoothly on hover/focus
      const controls = h(this.doc, "div", { class: "ay-split-edge-controls" });

      const grip = h(this.doc, "div", {
        class: "ay-split-grip",
        title: this.t("splitViewDragTip"),
      });
      grip.appendChild(
        makeSvg(this.doc, "0 0 16 16", 13, 13, [
          ["circle", { cx: "4", cy: "5.5", r: "1.25", fill: "currentColor" }],
          ["circle", { cx: "8", cy: "5.5", r: "1.25", fill: "currentColor" }],
          ["circle", { cx: "12", cy: "5.5", r: "1.25", fill: "currentColor" }],
          ["circle", { cx: "4", cy: "10.5", r: "1.25", fill: "currentColor" }],
          ["circle", { cx: "8", cy: "10.5", r: "1.25", fill: "currentColor" }],
          ["circle", { cx: "12", cy: "10.5", r: "1.25", fill: "currentColor" }],
        ])
      );
      const idxBadge = h(this.doc, "span", { class: "ay-split-pane-idx" });
      const titleEl = h(this.doc, "span", { class: "ay-split-pane-title" });
      grip.append(idxBadge, titleEl);

      grip.addEventListener("pointerdown", ev => {
        if (ev.button !== 0) {
          return;
        }
        this._startPaneDrag(ev, panelEl);
      });

      // Detach single pane (keeps tab open outside split)
      const detachBtn = h(this.doc, "button", {
        class: "ay-split-pane-act ay-split-pane-detach",
        type: "button",
        title: this.t("splitViewRemoveThisPane"),
        "aria-label": this.t("splitViewRemoveThisPane"),
      });
      detachBtn.appendChild(
        makeSvg(this.doc, "0 0 16 16", 12, 12, [
          ["rect", {
            x: "2", y: "3", width: "5.5", height: "10", rx: "1.2",
            fill: "none", stroke: "currentColor", "stroke-width": "1.4",
          }],
          ["path", {
            d: "M10 8h4M12.2 5.8L14.4 8l-2.2 2.2",
            fill: "none", stroke: "currentColor", "stroke-width": "1.4",
            "stroke-linecap": "round", "stroke-linejoin": "round",
          }],
        ])
      );
      detachBtn.addEventListener("pointerdown", ev => ev.stopPropagation());
      detachBtn.addEventListener("mousedown", ev => ev.stopPropagation());
      detachBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const curTab = this._findTabByPanelId(panelEl.id);
        if (curTab) {
          this.removePane(curTab);
        }
      });

      // Close single tab (keeps remaining N-1 panes split)
      const closeBtn = h(this.doc, "button", {
        class: "ay-split-pane-act ay-split-pane-close",
        type: "button",
        title: this.t("splitViewClosePaneTip"),
        "aria-label": this.t("splitViewClosePaneTip"),
      });
      closeBtn.appendChild(
        makeSvg(this.doc, "0 0 16 16", 11, 11, [
          ["path", {
            d: "M4 4l8 8M12 4l-8 8",
            stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round",
          }],
        ])
      );
      closeBtn.addEventListener("pointerdown", ev => ev.stopPropagation());
      closeBtn.addEventListener("mousedown", ev => ev.stopPropagation());
      closeBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const curTab = this._findTabByPanelId(panelEl.id);
        if (curTab) {
          this.closePane(curTab);
        }
      });

      controls.append(grip, detachBtn, closeBtn);
      handle.append(dots, controls);
      panelEl.appendChild(handle);
    }

    const idxBadge = handle.querySelector(".ay-split-pane-idx");
    if (idxBadge) {
      idxBadge.textContent = String(index + 1);
    }
    const titleEl = handle.querySelector(".ay-split-pane-title");
    if (titleEl && tab) {
      titleEl.textContent = (tab.label || "Tab").slice(0, 22);
    }
  }

  _capturePanelRects() {
    const map = new Map();
    if (!this.tabpanels) {
      return map;
    }
    for (const el of this.tabpanels.querySelectorAll(".split-view-panel")) {
      if (el.id) {
        map.set(el.id, el.getBoundingClientRect());
      }
    }
    return map;
  }

  _animateFlipSwap(beforeRects) {
    if (!beforeRects || !this.tabpanels) {
      return;
    }
    if (this.win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return;
    }
    for (const el of this.tabpanels.querySelectorAll(".split-view-panel")) {
      const oldRect = beforeRects.get(el.id);
      if (!oldRect) {
        continue;
      }
      const newRect = el.getBoundingClientRect();
      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;
      const sx = newRect.width > 0 ? oldRect.width / newRect.width : 1;
      const sy = newRect.height > 0 ? oldRect.height / newRect.height : 1;
      if (
        Math.abs(dx) < 2 &&
        Math.abs(dy) < 2 &&
        Math.abs(sx - 1) < 0.02 &&
        Math.abs(sy - 1) < 0.02
      ) {
        continue;
      }
      const prevTimer = this._flipTimers.get(el);
      if (prevTimer) {
        this.win.clearTimeout(prevTimer);
      }
      el.style.transition = "none";
      el.style.transformOrigin = "top left";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      // Force layout commit so the inverse transform applies before easing to identity.
      el.getBoundingClientRect();
      el.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
      const clear = () => {
        el.style.removeProperty("transition");
        el.style.removeProperty("transform-origin");
        el.style.removeProperty("transform");
        el.removeEventListener("transitionend", clear);
        this._flipTimers.delete(el);
      };
      el.addEventListener("transitionend", clear, { once: true });
      this._flipTimers.set(el, this.win.setTimeout(clear, 290));
    }
  }

  _startPaneDrag(e, sourcePanel) {
    e.preventDefault();
    e.stopPropagation();
    if (this._activeDragCleanup) {
      this._activeDragCleanup();
    }

    const sourceTab = this._findTabByPanelId(sourcePanel.id);
    if (!sourceTab?.splitview) {
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const captureEl = e.currentTarget;
    let dragged = false;
    let hitPanel = null;
    let ghost = null;

    const rects = [...this.tabpanels.querySelectorAll(".split-view-panel")].map(el => ({
      el,
      rect: el.getBoundingClientRect(),
    }));

    const moveGhost = (cx, cy) => {
      if (ghost) {
        ghost.style.transform = `translate3d(${Math.round(cx + 12)}px, ${Math.round(cy + 12)}px, 0) rotate(-1.5deg)`;
      }
    };

    const cleanup = () => {
      this.doc.removeEventListener("pointermove", onMove, true);
      this.doc.removeEventListener("pointerup", onUp, true);
      this.doc.removeEventListener("pointercancel", onUp, true);
      this.doc.removeEventListener("keydown", onKey, true);
      try {
        captureEl?.releasePointerCapture?.(pointerId);
      } catch {}
      ghost?.remove();
      ghost = null;
      this.tabpanels?.removeAttribute("data-ay-dragging");
      for (const { el } of rects) {
        el.removeAttribute("data-ay-drag-source");
        el.removeAttribute("data-ay-drop-target");
      }
      this._activeDragCleanup = null;
    };

    const onMove = ev => {
      if (!dragged && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
        return;
      }
      if (!dragged) {
        dragged = true;
        this.tabpanels.setAttribute("data-ay-dragging", "true");
        sourcePanel.setAttribute("data-ay-drag-source", "true");
        const idxText = sourcePanel.querySelector(".ay-split-pane-idx")?.textContent || "1";
        const titleText = (sourceTab.label || "Tab").slice(0, 26);
        ghost = h(this.doc, "div", { class: "ay-split-drag-ghost" });
        ghost.append(
          makeSvg(this.doc, "0 0 16 16", 13, 13, [
            ["circle", { cx: "4", cy: "5.5", r: "1.25", fill: "currentColor" }],
            ["circle", { cx: "8", cy: "5.5", r: "1.25", fill: "currentColor" }],
            ["circle", { cx: "12", cy: "5.5", r: "1.25", fill: "currentColor" }],
            ["circle", { cx: "4", cy: "10.5", r: "1.25", fill: "currentColor" }],
            ["circle", { cx: "8", cy: "10.5", r: "1.25", fill: "currentColor" }],
            ["circle", { cx: "12", cy: "10.5", r: "1.25", fill: "currentColor" }],
          ]),
          h(this.doc, "span", { class: "ay-split-pane-idx" }, idxText),
          h(this.doc, "span", { class: "ay-split-drag-ghost-title" }, titleText)
        );
        this.doc.documentElement.appendChild(ghost);
      }
      moveGhost(ev.clientX, ev.clientY);

      hitPanel = null;
      for (const { el, rect } of rects) {
        if (
          ev.clientX >= rect.left &&
          ev.clientX <= rect.right &&
          ev.clientY >= rect.top &&
          ev.clientY <= rect.bottom
        ) {
          hitPanel = el;
          break;
        }
      }
      for (const { el } of rects) {
        if (el === hitPanel && el !== sourcePanel) {
          el.setAttribute("data-ay-drop-target", "true");
        } else {
          el.removeAttribute("data-ay-drop-target");
        }
      }
    };

    const onUp = ev => {
      if (ev.type === "pointercancel") {
        cleanup();
        return;
      }
      if (!dragged) {
        this.gBrowser.selectedTab = sourceTab;
        cleanup();
        return;
      }
      const targetPanel = hitPanel;
      cleanup();
      if (targetPanel && targetPanel !== sourcePanel) {
        const targetTab = this._findTabByPanelId(targetPanel.id);
        const sv = this.gBrowser?.activeSplitView;
        if (targetTab && sv && targetTab.splitview === sv) {
          const beforeRects = this._capturePanelRects();
          const tabs = [...sv.tabs];
          const iA = tabs.indexOf(sourceTab);
          const iB = tabs.indexOf(targetTab);
          if (iA >= 0 && iB >= 0) {
            [tabs[iA], tabs[iB]] = [tabs[iB], tabs[iA]];
            reorderTabsInStrip(this.gBrowser, tabs);
            this.gBrowser.showSplitViewPanels(tabs);
            this._syncSplitViewUI(tabs.map(t => t.linkedPanel).filter(Boolean));
            this._animateFlipSwap(beforeRects);
            this.ayWin?.renderWorkspaces?.();
          }
        }
      }
    };

    const onKey = ev => {
      if (ev.key === "Escape") {
        cleanup();
      }
    };

    try {
      captureEl?.setPointerCapture?.(pointerId);
    } catch {}
    this._activeDragCleanup = cleanup;
    this.doc.addEventListener("pointermove", onMove, true);
    this.doc.addEventListener("pointerup", onUp, true);
    this.doc.addEventListener("pointercancel", onUp, true);
    this.doc.addEventListener("keydown", onKey, true);
  }

  _syncResizers(layoutId, sv) {
    for (const old of this.tabpanels.querySelectorAll(".ay-split-resizer")) {
      old.remove();
    }
    const specs = {
      "cols-2": ["c1"],
      "rows-2": ["r1"],
      "cols-3": ["c1-full", "c2-full"],
      "top-1-bottom-2": ["r1", "c1-bot"],
      "bottom-1-top-2": ["r1", "c1-top"],
      "left-1-right-2": ["c1", "r1-right"],
      "right-1-left-2": ["c1", "r1-left"],
      "grid-2x2": ["c1", "r1", "center"],
      "cols-4": ["c1-full", "c2-full", "c3-full"],
      "top-1-bottom-3": ["r1", "c1-bot", "c2-bot"],
      "grid-5-top2-bot3": ["r1", "t1-top", "b1-bot", "b2-bot"],
      "cols-5": ["c1-full", "c2-full", "c3-full", "c4-full"],
    };
    for (const kind of specs[layoutId] || []) {
      const bar = h(this.doc, "div", {
        class: "ay-split-resizer",
        "data-resizer": kind,
        "data-layout": layoutId,
      });
      bar.addEventListener("pointerdown", ev => this._startResize(ev, kind, layoutId, sv, bar));
      bar.addEventListener("dblclick", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!sv) {
          return;
        }
        const reset = {
          layoutId,
          ...(DEFAULT_RATIOS[layoutId] || DEFAULT_RATIOS["cols-2"]),
        };
        this.ratiosBySplitId.set(sv.splitViewId, reset);
        this._applyRatioVars(reset, layoutId);
      });
      this.tabpanels.appendChild(bar);
    }
  }

  _startResize(e, kind, layoutId, sv, barEl) {
    if (e.button !== 0 || !sv) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (this._activeDragCleanup) {
      this._activeDragCleanup();
    }

    const box = this.tabpanels.getBoundingClientRect();
    const ratios = { ...this._getRatios(sv, layoutId) };
    const pointerId = e.pointerId;
    this.tabpanels.setAttribute("data-ay-resizing", "true");
    barEl?.setAttribute("data-active", "true");

    const cleanup = () => {
      this.doc.removeEventListener("pointermove", onMove, true);
      this.doc.removeEventListener("pointerup", onUp, true);
      this.doc.removeEventListener("pointercancel", onUp, true);
      this.doc.removeEventListener("keydown", onKey, true);
      try {
        barEl?.releasePointerCapture?.(pointerId);
      } catch {}
      barEl?.removeAttribute("data-active");
      this.tabpanels?.removeAttribute("data-ay-resizing");
      this._activeDragCleanup = null;
    };

    const onMove = ev => {
      const px = clamp(((ev.clientX - box.left - 6) / Math.max(1, box.width - 12)) * 100, 12, 88);
      const py = clamp(((ev.clientY - box.top - 6) / Math.max(1, box.height - 12)) * 100, 15, 85);

      if (kind === "c1" || kind === "c1-bot" || kind === "c1-top") {
        ratios.c1 =
          layoutId === "top-1-bottom-3"
            ? clamp(px, 14, ratios.c2 - 12)
            : clamp(px, 18, 82);
      } else if (kind === "c1-full") {
        ratios.c1 = clamp(px, 12, ratios.c2 - 12);
      } else if (kind === "c2-full" || kind === "c2-bot") {
        const hi =
          layoutId === "cols-4" || layoutId === "cols-5"
            ? ratios.c3 - 12
            : 88;
        ratios.c2 = clamp(px, ratios.c1 + 12, hi);
      } else if (kind === "c3-full") {
        const hi = layoutId === "cols-5" ? ratios.c4 - 12 : 88;
        ratios.c3 = clamp(px, ratios.c2 + 12, hi);
      } else if (kind === "c4-full") {
        ratios.c4 = clamp(px, ratios.c3 + 12, 88);
      } else if (kind === "t1-top") {
        ratios.t1 = clamp(px, 18, 82);
      } else if (kind === "b1-bot") {
        ratios.b1 = clamp(px, 14, ratios.b2 - 14);
      } else if (kind === "b2-bot") {
        ratios.b2 = clamp(px, ratios.b1 + 14, 86);
      } else if (kind === "r1" || kind === "r1-left" || kind === "r1-right") {
        ratios.r1 = py;
      } else if (kind === "center") {
        ratios.c1 = clamp(px, 18, 82);
        ratios.r1 = py;
      }
      this._applyRatioVars(ratios, layoutId);
    };

    const onUp = () => {
      this.ratiosBySplitId.set(sv.splitViewId, ratios);
      cleanup();
    };

    const onKey = ev => {
      if (ev.key === "Escape") {
        cleanup();
      }
    };

    try {
      barEl?.setPointerCapture?.(pointerId);
    } catch {}
    this._activeDragCleanup = cleanup;
    this.doc.addEventListener("pointermove", onMove, true);
    this.doc.addEventListener("pointerup", onUp, true);
    this.doc.addEventListener("pointercancel", onUp, true);
    this.doc.addEventListener("keydown", onKey, true);
  }

  _createNewWorkspaceTab() {
    const activeWs = this.ayWin?._workspacesMod?.getById(
      this.ayWin._activeWorkspaceId
    );
    const created = this.gBrowser.addTrustedTab("about:newtab", {
      userContextId: activeWs?.userContextId || 0,
    });
    if (activeWs) {
      this.ayWin._tagTab(created, activeWs);
    }
    return created;
  }

  applySnapLayout(layoutId) {
    const spec = SPLIT_LAYOUTS.find(l => l.id === layoutId);
    if (!spec || !this.gBrowser) {
      return;
    }
    const need = spec.count;
    const activeWsId = this.ayWin?._activeWorkspaceId;
    const wsTabs = (this.ayWin?._tabsForWorkspace?.(activeWsId) || [...this.gBrowser.tabs]).filter(
      t => !t.pinned && !t.hasAttribute("customizemode")
    );
    let sv = this.gBrowser.activeSplitView;

    if (sv) {
      const current = [...sv.tabs];
      if (current.length < need) {
        const candidates = wsTabs.filter(t => !t.splitview);
        const toAdd = [];
        for (const c of candidates) {
          if (current.length + toAdd.length >= need) {
            break;
          }
          toAdd.push(c);
        }
        while (current.length + toAdd.length < need) {
          toAdd.push(this._createNewWorkspaceTab());
        }
        sv.addTabs(toAdd);
        this.layoutBySplitId.set(sv.splitViewId, layoutId);
        const updated = [...sv.tabs];
        this.gBrowser.showSplitViewPanels(updated);
        this._syncSplitViewUI(updated.map(t => t.linkedPanel).filter(Boolean));
      } else if (current.length > need) {
        // Cleanly dissolve & re-wrap only the first `need` tabs
        const keep = current.slice(0, need);
        const wasSelectedOut = current.slice(need).some(t => t.selected);
        const oldGroup = sv.group;
        sv.unsplitTabs("ay_resize_layout");
        if (sv.isConnected) {
          sv.remove();
        }
        const newSv = this.gBrowser.addTabSplitView(keep, { insertBefore: keep[0] });
        if (newSv) {
          if (oldGroup) {
            try {
              this.gBrowser.moveTabToExistingGroup(keep[0], oldGroup);
            } catch {}
          }
          this.layoutBySplitId.set(newSv.splitViewId, layoutId);
          if (wasSelectedOut) {
            this.gBrowser.selectedTab = keep[0];
          }
          this.gBrowser.showSplitViewPanels(newSv.tabs);
          this._syncSplitViewUI(newSv.tabs.map(t => t.linkedPanel).filter(Boolean));
        }
      } else {
        this.layoutBySplitId.set(sv.splitViewId, layoutId);
        const updated = [...sv.tabs];
        this.gBrowser.showSplitViewPanels(updated);
        this._syncSplitViewUI(updated.map(t => t.linkedPanel).filter(Boolean));
      }
    } else {
      const selected = this.gBrowser.selectedTab;
      const collected = [];
      if (selected && !selected.pinned && !selected.splitview && !selected.hasAttribute("customizemode")) {
        collected.push(selected);
      }
      for (const t of wsTabs) {
        if (collected.length >= need) {
          break;
        }
        if (!collected.includes(t) && !t.splitview) {
          collected.push(t);
        }
      }
      while (collected.length < need) {
        collected.push(this._createNewWorkspaceTab());
      }
      sv = this.gBrowser.addTabSplitView(collected);
      if (sv) {
        this.layoutBySplitId.set(sv.splitViewId, layoutId);
        this.gBrowser.selectedTab = collected[0];
        this.gBrowser.showSplitViewPanels(sv.tabs);
        this._syncSplitViewUI(sv.tabs.map(t => t.linkedPanel).filter(Boolean));
      }
    }
    this.ayWin?.renderWorkspaces?.();
    this.closePopover();
  }

  addPane(tab = null, targetSv = null) {
    const sv = targetSv || this.gBrowser?.activeSplitView;
    if (!sv) {
      this.applySnapLayout("cols-2");
      return;
    }
    if (sv.tabs.length >= MAX_PANES) {
      return;
    }
    const target = tab || this._createNewWorkspaceTab();
    this.ayWin?._memorySaver?.wakeHomeTab?.(target);
    sv.addTabs([target]);
    const nextTabs = [...sv.tabs];
    this.layoutBySplitId.set(
      sv.splitViewId,
      DEFAULT_LAYOUT_BY_COUNT[nextTabs.length] || "cols-5"
    );
    this.gBrowser.selectedTab = target;
    this.gBrowser.showSplitViewPanels(nextTabs);
    this._syncSplitViewUI(nextTabs.map(t => t.linkedPanel).filter(Boolean));
    this.ayWin?.renderWorkspaces?.();
    this.closePopover();
  }

  removePane(tab) {
    const sv = tab?.splitview || this.gBrowser?.activeSplitView;
    if (!sv || !tab) {
      return null;
    }
    if (sv.tabs.length <= 2) {
      const leaving = [...sv.tabs];
      sv.unsplitTabs("ay_remove");
      if (sv.isConnected) {
        sv.remove();
      }
      for (const lt of leaving) {
        if (lt !== this.gBrowser?.selectedTab) {
          this._deactivateInactivePanel(this.doc.getElementById(lt.linkedPanel));
        }
      }
      this._clearSplitViewUI();
      this.ayWin?.renderWorkspaces?.();
      return null;
    }
    const remaining = sv.tabs.filter(t => t !== tab);
    const wasSelected = tab.selected;
    const oldGroup = sv.group;
    const anchorTab = remaining[0];
    const nextLayout = DEFAULT_LAYOUT_BY_COUNT[remaining.length] || "cols-2";

    // Dissolve old wrapper cleanly so private #tabs & #splitViewPanels stay consistent,
    // then immediately re-wrap the remaining N-1 tabs into a fresh split view.
    sv.unsplitTabs("ay_remove_one");
    if (sv.isConnected) {
      sv.remove();
    }
    const newSv = this.gBrowser.addTabSplitView(remaining, {
      insertBefore: anchorTab,
    });
    if (newSv) {
      if (oldGroup) {
        try {
          this.gBrowser.moveTabToExistingGroup(remaining[0], oldGroup);
        } catch {}
      }
      try {
        this.gBrowser.moveTabAfter(tab, remaining[remaining.length - 1]);
      } catch {}
      this.layoutBySplitId.set(newSv.splitViewId, nextLayout);
      if (wasSelected) {
        this.gBrowser.selectedTab = remaining[0];
      }
      this.gBrowser.showSplitViewPanels(newSv.tabs);
      this._syncSplitViewUI(newSv.tabs.map(t => t.linkedPanel).filter(Boolean));
    }
    if (tab !== this.gBrowser?.selectedTab) {
      this._deactivateInactivePanel(this.doc.getElementById(tab.linkedPanel));
    }
    this.ayWin?.renderWorkspaces?.();
    return newSv;
  }

  closePane(tab) {
    if (!tab) {
      return;
    }
    if (tab.splitview) {
      this.removePane(tab);
    }
    this.gBrowser.removeTab(tab);
    this.ayWin?.renderWorkspaces?.();
  }

  _syncNavbarButton() {
    if (!this.btn) {
      return;
    }
    const sv = this.gBrowser?.activeSplitView;
    const isActive = Boolean(sv && this.gBrowser?.selectedTab?.splitview && sv.tabs.length >= 2);
    this.btn.setAttribute("data-active", String(isActive));
    this.btn.setAttribute("title", this.t("splitViewBtnTip"));
    this.btn.setAttribute("aria-label", this.t("splitViewBtnTip"));

    let badge = this.btn.querySelector(".ay-sv-btn-badge");
    if (isActive) {
      if (!badge) {
        badge = h(this.doc, "span", { class: "ay-sv-btn-badge" });
        this.btn.appendChild(badge);
      }
      badge.textContent = String(sv.tabs.length);
    } else if (badge) {
      badge.remove();
    }
  }

  togglePopover() {
    if (!this.popover) {
      return;
    }
    if (!this.popover.hidden) {
      this.closePopover();
    } else {
      this.openPopover();
    }
  }

  openPopover() {
    if (!this.popover) {
      return;
    }
    this.ayWin?.closeColorsPopover?.();
    this.ayWin?.closeProfilePopover?.();
    this.ayWin?.closeTabCtxMenu?.();
    this.renderPopover();
    this.popover.hidden = false;
    this.btn?.setAttribute("data-open", "true");
  }

  closePopover() {
    if (!this.popover) {
      return;
    }
    this.popover.hidden = true;
    this.btn?.setAttribute("data-open", "false");
  }

  renderPopover() {
    if (!this.popover) {
      return;
    }
    this.popover.replaceChildren();
    const sv = this.gBrowser?.activeSplitView;
    const activeLayout =
      sv && this.gBrowser?.selectedTab?.splitview && sv.tabs.length >= 2
        ? this._effectiveLayout(sv, sv.tabs.length)
        : "";

    const head = h(this.doc, "div", { class: "ay-sv-pop-head" });
    head.append(
      h(this.doc, "div", { class: "ay-pop-header" }, this.t("splitViewTitle")),
      h(this.doc, "div", { class: "ay-sv-pop-sub" }, this.t("splitViewSub"))
    );
    this.popover.append(head);

    for (const count of [2, 3, 4, 5]) {
      const group = SPLIT_LAYOUTS.filter(l => l.count === count);
      const sec = h(this.doc, "div", { class: "ay-sv-group" });
      sec.append(
        h(
          this.doc,
          "div",
          { class: "ay-sv-group-title" },
          this.t("splitViewGroupLabel", { count })
        )
      );
      const grid = h(this.doc, "div", { class: "ay-sv-grid" });
      for (const spec of group) {
        const card = h(this.doc, "button", {
          class: "ay-sv-card",
          type: "button",
          title: this.t(spec.labelKey),
          "aria-label": this.t(spec.labelKey),
          "data-active": String(activeLayout === spec.id),
        });
        const svg = makeSvg(
          this.doc,
          "0 0 100 100",
          68,
          44,
          spec.rects.map(([x, y, w, ht]) => [
            "rect",
            {
              x,
              y,
              width: w,
              height: ht,
              rx: 6,
              class: "ay-sv-wf-cell",
            },
          ])
        );
        svg.setAttribute("preserveAspectRatio", "none");
        card.append(svg, h(this.doc, "span", { class: "ay-sv-card-lbl" }, this.t(spec.labelKey)));
        card.addEventListener("click", () => this.applySnapLayout(spec.id));
        grid.append(card);
      }
      sec.append(grid);
      this.popover.append(sec);
    }

    if (sv && sv.tabs.length >= 2) {
      const foot = h(this.doc, "div", { class: "ay-sv-pop-foot" });
      if (sv.tabs.length < MAX_PANES) {
        const addBtn = h(
          this.doc,
          "button",
          { class: "ay-sv-foot-btn", type: "button" },
          `+ ${this.t("splitViewAddPane")}`
        );
        addBtn.addEventListener("click", () => this.addPane(null, sv));
        foot.append(addBtn);
      }
      const revBtn = h(
        this.doc,
        "button",
        { class: "ay-sv-foot-btn", type: "button" },
        this.t("splitViewReverse")
      );
      revBtn.addEventListener("click", () => {
        sv.reverseTabs("ay_menu");
        this.closePopover();
      });
      const sepBtn = h(
        this.doc,
        "button",
        { class: "ay-sv-foot-btn ay-sv-foot-danger", type: "button" },
        this.t("splitViewUnsplitAll")
      );
      sepBtn.addEventListener("click", () => {
        sv.unsplitTabs("ay_menu");
        if (sv.isConnected) {
          sv.remove();
        }
        this._clearSplitViewUI();
        this.ayWin?.renderWorkspaces?.();
        this.closePopover();
      });
      foot.append(revBtn, sepBtn);
      this.popover.append(foot);
    }
  }

  destroy() {
    if (this._activeDragCleanup) {
      this._activeDragCleanup();
    }
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    for (const id of this._warmTimers) {
      this.win.clearTimeout(id);
    }
    this._warmTimers = [];
    for (const [target, type, fn, opts] of this._listeners) {
      target?.removeEventListener?.(type, fn, opts);
    }
    this._listeners = [];
    if (this.tabpanels && this._origPanelsDesc) {
      Object.defineProperty(this.tabpanels, "splitViewPanels", this._origPanelsDesc);
    }
    if (this.tabpanels && this._origSetActive) {
      this.tabpanels.setSplitViewActive = this._origSetActive;
    }
  }
}

export const AyascellSplitView = {
  MAX_PANES,
  SPLIT_LAYOUTS,
  attach(win, ayWin) {
    return new AyascellSplitViewController(win, ayWin);
  },
};
