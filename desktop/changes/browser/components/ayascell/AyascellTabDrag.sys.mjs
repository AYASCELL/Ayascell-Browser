/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * AYASCELL Chrome-Style Tab Drag & Drop + Smart Split View / Tab Group Choice
 * - Sidebar tab list drag & drop (also accepts drags originating from top strip).
 * - Reorder tabs, reorder panes inside the same Split View, extract out of
 *   Tab Groups / Split Views, drop onto Group / Split headers, or drag outside
 *   the browser window to detach into a new window.
 * - Center-drop onto a tab or Split View opens a crisp choice popover:
 *   Split View vs Tab Group.
 * - Capture-phase drop enhancement on #tabbrowser-tabs keeps Firefox's native
 *   handle_dragstart, reorder, drag-out-of-group, and detach-to-window intact.
 */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AyascellI18n: "resource:///modules/ayascell/AyascellI18n.sys.mjs",
});

const HTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";
const TAB_DROP_TYPE = "application/x-moz-tabbrowser-tab";
const MAX_SPLIT_PANES = 5;
const GROUP_COLOR_CYCLE = [
  "orange",
  "blue",
  "green",
  "purple",
  "cyan",
  "pink",
  "yellow",
  "red",
];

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

function makeIcon(doc, kind) {
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  if (kind === "split") {
    const r = doc.createElementNS(SVG_NS, "rect");
    r.setAttribute("x", "2");
    r.setAttribute("y", "2.5");
    r.setAttribute("width", "12");
    r.setAttribute("height", "11");
    r.setAttribute("rx", "1.8");
    const p = doc.createElementNS(SVG_NS, "path");
    p.setAttribute("d", "M8 2.5v11");
    svg.append(r, p);
  } else {
    const p = doc.createElementNS(SVG_NS, "path");
    p.setAttribute(
      "d",
      "M2.2 4.4a1.2 1.2 0 0 1 1.2-1.2h3l1.4 1.6h4.8a1.2 1.2 0 0 1 1.2 1.2v5.8a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z"
    );
    svg.append(p);
  }
  return svg;
}

class AyascellTabDragController {
  constructor(win, ayWin) {
    this.win = win;
    this.doc = win.document;
    this.ayWin = ayWin;
    this.gBrowser = win.gBrowser;
    this.listEl = this.doc.getElementById("ayascell-workspaces-tabs");
    this.popupEl = this.doc.getElementById("ayascell-drop-choice-popup");
    this._drag = null;
    this._cleanups = [];
    this._bound = false;
    this._init();
  }

  t(key, vars = null) {
    return lazy.AyascellI18n.t(key, vars);
  }

  _on(target, type, fn, opts = false) {
    if (!target) {
      return;
    }
    target.addEventListener(type, fn, opts);
    this._cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  _init() {
    if (this._bound) {
      return;
    }
    this._bound = true;

    if (this.listEl) {
      this._on(this.listEl, "dragstart", ev => this._onSidebarDragStart(ev));
      this._on(this.listEl, "dragover", ev => this._onSidebarDragOver(ev));
      this._on(this.listEl, "dragleave", ev => this._onSidebarDragLeave(ev));
      this._on(this.listEl, "drop", ev => this._onSidebarDrop(ev));
      this._on(this.listEl, "dragend", ev => this._onSidebarDragEnd(ev));
    }

    if (this.gBrowser?.tabContainer) {
      this._on(
        this.gBrowser.tabContainer,
        "drop",
        ev => this._onTopStripDropCapture(ev),
        true
      );
    }

    this._on(
      this.doc,
      "mousedown",
      ev => {
        if (this.popupEl && !this.popupEl.hidden) {
          if (!this.popupEl.contains(ev.target)) {
            this.closeDropChoice();
          }
        }
      },
      true
    );

    this._on(
      this.doc,
      "keydown",
      ev => {
        if (ev.key === "Escape" && this.popupEl && !this.popupEl.hidden) {
          this.closeDropChoice();
          ev.stopPropagation();
        }
      },
      true
    );
  }

  _clearMarkers() {
    if (!this.listEl) {
      return;
    }
    this.listEl.removeAttribute("data-drop-ungroup");
    this.listEl.removeAttribute("data-drop-badge");
    for (const el of this.listEl.querySelectorAll(
      "[data-drop-pos], [data-drop-into], [data-drop-full], [data-drop-badge]"
    )) {
      el.removeAttribute("data-drop-pos");
      el.removeAttribute("data-drop-into");
      el.removeAttribute("data-drop-full");
      el.removeAttribute("data-drop-badge");
    }
    for (const el of this.listEl.querySelectorAll(".ay-dragging")) {
      el.classList.remove("ay-dragging");
    }
  }

  _resolveDraggedTab(ev) {
    if (this._drag?.kind === "tab" && this._drag.tab) {
      return this._drag.tab;
    }
    try {
      const raw = ev.dataTransfer?.mozGetDataAt?.(TAB_DROP_TYPE, 0);
      if (raw && this.gBrowser?.isTab?.(raw) && raw.ownerDocument === this.doc) {
        return raw;
      }
    } catch {}
    return null;
  }

  _sameActiveWorkspace(tab) {
    if (!tab || !this.ayWin?._getTabWorkspaceId) {
      return false;
    }
    return this.ayWin._getTabWorkspaceId(tab) === this.ayWin._activeWorkspaceId;
  }

  _nextGroupColor() {
    const existing = this.gBrowser?.tabGroups?.length || 0;
    return GROUP_COLOR_CYCLE[existing % GROUP_COLOR_CYCLE.length];
  }

  _cleanupFirefoxDragVisuals(draggedTab = null, dropElement = null) {
    const dnd = this.gBrowser?.tabContainer?.tabDragAndDrop;
    if (draggedTab) {
      try {
        dnd?.finishMoveTogetherSelectedTabs?.(draggedTab);
      } catch {}
    }
    try {
      dnd?.finishAnimateTabMove?.();
    } catch {}
    try {
      dnd?._resetTabsAfterDrop?.(draggedTab?.ownerDocument || this.doc);
    } catch {}
    try {
      if (dnd?._tabDropIndicator) {
        dnd._tabDropIndicator.hidden = true;
      }
    } catch {}
    try {
      this.gBrowser?.tabContainer?.removeAttribute?.("movingtab");
      this.gBrowser?.tabContainer?.removeAttribute?.("movingtab-group");
      this.gBrowser?.tabContainer?.removeAttribute?.("movingtab-ungroup");
      this.gBrowser?.tabContainer?.removeAttribute?.("movingtab-addToGroup");
      this.win.gNavToolbox?.removeAttribute?.("movingtab");
      if (dropElement?.removeAttribute) {
        dropElement.removeAttribute("dragover-groupTarget");
      }
      for (const el of this.gBrowser?.tabContainer?.querySelectorAll?.(
        "[dragover-groupTarget]"
      ) || []) {
        el.removeAttribute("dragover-groupTarget");
      }
      if (draggedTab) {
        delete draggedTab._dragData;
      }
    } catch {}
  }

  closeDropChoice() {
    if (this.popupEl) {
      this.popupEl.hidden = true;
      this.popupEl.replaceChildren();
    }
  }

  showDropChoice(sourceTab, targetTab, clientX, clientY) {
    if (
      !this.popupEl ||
      !sourceTab ||
      !targetTab ||
      sourceTab === targetTab ||
      sourceTab.closing ||
      targetTab.closing ||
      sourceTab.pinned ||
      targetTab.pinned
    ) {
      return;
    }
    if (
      this.ayWin?._getTabWorkspaceId &&
      this.ayWin._getTabWorkspaceId(sourceTab) !==
        this.ayWin._getTabWorkspaceId(targetTab)
    ) {
      return;
    }

    this.popupEl.replaceChildren();
    this.popupEl.append(
      h(this.doc, "div", { class: "ay-drop-choice-head" }, this.t("dropChoiceTitle"))
    );

    const targetSv = targetTab.splitview;
    const sameSplit = Boolean(targetSv && sourceTab.splitview === targetSv);
    const splitFull = Boolean(
      targetSv && !sameSplit && targetSv.tabs.length >= MAX_SPLIT_PANES
    );
    const splitDisabled = sameSplit || splitFull;
    const splitLabel = splitFull
      ? this.t("dropChoiceSplitFull")
      : targetSv
        ? this.t("dropChoiceSplitAdd", { count: targetSv.tabs.length })
        : this.t("dropChoiceSplit");

    const splitBtn = h(this.doc, "button", {
      class: "ay-drop-choice-btn",
      type: "button",
    });
    if (splitDisabled) {
      splitBtn.disabled = true;
    }
    const splitIcon = h(this.doc, "span", { class: "ay-drop-choice-icon" });
    splitIcon.append(makeIcon(this.doc, "split"));
    const splitText = h(this.doc, "span", { class: "ay-drop-choice-text" });
    splitText.append(
      h(this.doc, "span", { class: "ay-drop-choice-title" }, splitLabel),
      h(this.doc, "span", { class: "ay-drop-choice-sub" }, this.t("dropChoiceSplitSub"))
    );
    splitBtn.append(splitIcon, splitText);
    splitBtn.addEventListener("click", () => {
      this.closeDropChoice();
      this._combineIntoSplitView(sourceTab, targetTab);
    });

    const targetGrp = targetTab.group;
    const sameGroup = Boolean(targetGrp && sourceTab.group === targetGrp);
    const grpLabel = targetGrp
      ? this.t("dropChoiceGroupAdd")
      : this.t("dropChoiceGroup");
    const grpBtn = h(this.doc, "button", {
      class: "ay-drop-choice-btn",
      type: "button",
    });
    if (sameGroup) {
      grpBtn.disabled = true;
    }
    const grpIcon = h(this.doc, "span", { class: "ay-drop-choice-icon" });
    grpIcon.append(makeIcon(this.doc, "group"));
    const grpText = h(this.doc, "span", { class: "ay-drop-choice-text" });
    grpText.append(
      h(this.doc, "span", { class: "ay-drop-choice-title" }, grpLabel),
      h(this.doc, "span", { class: "ay-drop-choice-sub" }, this.t("dropChoiceGroupSub"))
    );
    grpBtn.append(grpIcon, grpText);
    grpBtn.addEventListener("click", () => {
      this.closeDropChoice();
      this._combineIntoTabGroup(sourceTab, targetTab);
    });

    this.popupEl.append(splitBtn, grpBtn);
    this.popupEl.hidden = false;

    const pw = 256;
    const ph = 148;
    const left = Math.max(8, Math.min(this.win.innerWidth - pw - 8, clientX - 24));
    const top = Math.max(8, Math.min(this.win.innerHeight - ph - 8, clientY + 8));
    this.popupEl.style.left = `${left}px`;
    this.popupEl.style.top = `${top}px`;
    this.popupEl.style.right = "auto";
    this.popupEl.style.insetInlineEnd = "auto";
  }

  _combineIntoSplitView(sourceTab, targetTab) {
    try {
      this.ayWin?._memorySaver?.wakeHomeTab?.(sourceTab);
      this.ayWin?._memorySaver?.wakeHomeTab?.(targetTab);
      if (sourceTab.splitview && sourceTab.splitview !== targetTab.splitview) {
        this.ayWin?._splitView?.removePane(sourceTab);
      }
      if (targetTab.splitview) {
        this.ayWin?._splitView?.addPane(sourceTab, targetTab.splitview);
      } else {
        if (sourceTab.group && sourceTab.group !== targetTab.group) {
          this.gBrowser.ungroupTab(sourceTab);
        }
        const sv = this.gBrowser.addTabSplitView([targetTab, sourceTab], {
          insertBefore: targetTab,
        });
        if (sv) {
          this.gBrowser.selectedTab = sourceTab;
          this.gBrowser.showSplitViewPanels(sv.tabs);
          this.ayWin?._splitView?._syncSplitViewUI?.(
            sv.tabs.map(t => t.linkedPanel).filter(Boolean)
          );
        }
      }
    } catch (ex) {
      console.warn("AYASCELL TabDrag: split combine error:", ex);
    }
    this.ayWin?.renderWorkspaces?.();
  }

  _combineIntoTabGroup(sourceTab, targetTab) {
    try {
      if (sourceTab.splitview && !targetTab.splitview) {
        this.ayWin?._splitView?.removePane(sourceTab);
      }
      if (targetTab.group) {
        targetTab.group.addTabs([sourceTab]);
        targetTab.group.collapsed = false;
      } else {
        this.gBrowser.addTabGroup([targetTab, sourceTab], {
          insertBefore: targetTab,
          isUserTriggered: true,
          color: this._nextGroupColor(),
        });
      }
    } catch (ex) {
      console.warn("AYASCELL TabDrag: group combine error:", ex);
    }
    this.ayWin?.renderWorkspaces?.();
  }

  _onSidebarDragStart(ev) {
    if (ev.target.closest("button, input")) {
      ev.preventDefault();
      return;
    }
    const row = ev.target.closest(".ay-ws-tab-item");
    if (row?._ayTab && !row._ayTab.closing) {
      this._drag = { kind: "tab", tab: row._ayTab, handled: false };
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/x-ayascell-tab", "1");
      row.classList.add("ay-dragging");
      return;
    }
    const svHeader = ev.target.closest(".ay-sv-sb-header");
    if (svHeader?._aySplitView) {
      this._drag = {
        kind: "splitview",
        splitView: svHeader._aySplitView,
        handled: false,
      };
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/x-ayascell-sv", "1");
    }
  }

  _onSidebarDragOver(ev) {
    this._clearMarkers();
    const draggedTab = this._resolveDraggedTab(ev);
    const draggedSv =
      this._drag?.kind === "splitview" ? this._drag.splitView : null;
    if (!draggedTab && !draggedSv) {
      return;
    }
    if (draggedTab && !this._sameActiveWorkspace(draggedTab)) {
      return;
    }

    ev.preventDefault();
    ev.dataTransfer.dropEffect = "move";

    const grpHeader = ev.target.closest(".ay-tg-header");
    if (grpHeader?._ayGroup && draggedTab && !draggedTab.pinned) {
      const card = grpHeader.closest(".ay-tg-card");
      if (card) {
        card.setAttribute("data-drop-into", "true");
      }
      return;
    }

    const svHeader = ev.target.closest(".ay-sv-sb-header");
    if (svHeader?._aySplitView && draggedTab && !draggedTab.pinned) {
      const sv = svHeader._aySplitView;
      if (sv !== draggedTab.splitview) {
        const card = svHeader.closest(".ay-sv-sidebar-card");
        if (card) {
          card.setAttribute(
            sv.tabs.length < MAX_SPLIT_PANES ? "data-drop-into" : "data-drop-full",
            "true"
          );
        }
      }
      return;
    }

    const row = ev.target.closest(".ay-ws-tab-item");
    if (row?._ayTab && draggedTab && row._ayTab !== draggedTab) {
      const rect = row.getBoundingClientRect();
      const ratio = (ev.clientY - rect.top) / Math.max(1, rect.height);
      if (ratio < 0.28) {
        row.setAttribute("data-drop-pos", "before");
      } else if (ratio > 0.72) {
        row.setAttribute("data-drop-pos", "after");
      } else if (!draggedTab.pinned && !row._ayTab.pinned) {
        row.setAttribute("data-drop-pos", "onto");
        row.setAttribute("data-drop-badge", this.t("dropBadgeCombine"));
      } else {
        row.setAttribute("data-drop-pos", ratio < 0.5 ? "before" : "after");
      }
      return;
    }

    if (draggedTab && (draggedTab.group || draggedTab.splitview)) {
      this.listEl.setAttribute("data-drop-ungroup", "true");
      this.listEl.setAttribute("data-drop-badge", this.t("dropBadgeUngroup"));
    }
  }

  _onSidebarDragLeave(ev) {
    if (!this.listEl?.contains(ev.relatedTarget)) {
      this._clearMarkers();
    }
  }

  _onSidebarDrop(ev) {
    const draggedTab = this._resolveDraggedTab(ev);
    const draggedSv =
      this._drag?.kind === "splitview" ? this._drag.splitView : null;
    if (!draggedTab && !draggedSv) {
      this._clearMarkers();
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (this._drag) {
      this._drag.handled = true;
    }

    const grpHeader = ev.target.closest(".ay-tg-header");
    const svHeader = ev.target.closest(".ay-sv-sb-header");
    const row = ev.target.closest(".ay-ws-tab-item");
    const dropPos = row?.getAttribute("data-drop-pos") || "";

    this._clearMarkers();

    if (draggedSv && row?._ayTab) {
      try {
        const targetAnchor = row._ayTab.splitview || row._ayTab;
        if (targetAnchor !== draggedSv) {
          if (dropPos === "before") {
            this.gBrowser.moveTabBefore(draggedSv, targetAnchor);
          } else {
            this.gBrowser.moveTabAfter(draggedSv, targetAnchor);
          }
        }
      } catch (ex) {
        console.warn("AYASCELL TabDrag: split reorder error:", ex);
      }
      this.ayWin?.renderWorkspaces?.();
      return;
    }

    if (!draggedTab || !this._sameActiveWorkspace(draggedTab)) {
      return;
    }

    try {
      if (grpHeader?._ayGroup && !draggedTab.pinned) {
        const grp = grpHeader._ayGroup;
        if (draggedTab.splitview) {
          this.ayWin?._splitView?.removePane(draggedTab);
        }
        grp.addTabs([draggedTab]);
        grp.collapsed = false;
      } else if (svHeader?._aySplitView && !draggedTab.pinned) {
        const sv = svHeader._aySplitView;
        if (sv !== draggedTab.splitview && sv.tabs.length < MAX_SPLIT_PANES) {
          if (draggedTab.splitview) {
            this.ayWin?._splitView?.removePane(draggedTab);
          }
          this.ayWin?._memorySaver?.wakeHomeTab?.(draggedTab);
          this.ayWin?._splitView?.addPane(draggedTab, sv);
        }
      } else if (row?._ayTab && row._ayTab !== draggedTab) {
        const targetTab = row._ayTab;
        const rect = row.getBoundingClientRect();
        const ratio = (ev.clientY - rect.top) / Math.max(1, rect.height);
        const pos =
          dropPos ||
          (ratio < 0.28
            ? "before"
            : ratio > 0.72
              ? "after"
              : !draggedTab.pinned && !targetTab.pinned
                ? "onto"
                : ratio < 0.5
                  ? "before"
                  : "after");

        if (pos === "onto") {
          this.showDropChoice(draggedTab, targetTab, ev.clientX, ev.clientY);
          return;
        }

        if (
          draggedTab.splitview &&
          targetTab.splitview === draggedTab.splitview
        ) {
          const sv = draggedTab.splitview;
          this.gBrowser.handleTabMove(sv, () => {
            sv.insertBefore(
              draggedTab,
              pos === "before" ? targetTab : targetTab.nextSibling
            );
          });
          const nextTabs = [...sv.tabs];
          this.gBrowser.showSplitViewPanels(nextTabs);
          this.ayWin?._splitView?._syncSplitViewUI?.(
            nextTabs.map(t => t.linkedPanel).filter(Boolean)
          );
        } else {
          if (draggedTab.splitview) {
            this.ayWin?._splitView?.removePane(draggedTab);
          }
          if (draggedTab.group && draggedTab.group !== targetTab.group) {
            this.gBrowser.ungroupTab(draggedTab);
          }
          if (targetTab.group && draggedTab.group !== targetTab.group) {
            targetTab.group.addTabs([draggedTab]);
          }
          const anchor =
            targetTab.splitview && !draggedTab.splitview
              ? targetTab.splitview
              : targetTab;
          if (pos === "before") {
            this.gBrowser.moveTabBefore(draggedTab, anchor);
          } else {
            this.gBrowser.moveTabAfter(draggedTab, anchor);
          }
        }
      } else if (draggedTab.group || draggedTab.splitview) {
        if (draggedTab.splitview) {
          this.ayWin?._splitView?.removePane(draggedTab);
        }
        if (draggedTab.group) {
          this.gBrowser.ungroupTab(draggedTab);
          const wsTabs =
            this.ayWin?._tabsForWorkspace?.(this.ayWin._activeWorkspaceId) || [];
          const last = wsTabs.filter(t => t !== draggedTab).at(-1);
          if (last) {
            this.gBrowser.moveTabAfter(draggedTab, last.splitview || last);
          }
        }
      }
    } catch (ex) {
      console.warn("AYASCELL TabDrag: drop error:", ex);
    }

    this.ayWin?.renderWorkspaces?.();
  }

  _onSidebarDragEnd(ev) {
    this._clearMarkers();
    const drag = this._drag;
    this._drag = null;
    if (
      !drag ||
      drag.handled ||
      drag.kind !== "tab" ||
      !drag.tab ||
      drag.tab.pinned ||
      drag.tab.closing ||
      this.gBrowser.tabs.length <= 1 ||
      ev.dataTransfer?.dropEffect !== "none"
    ) {
      return;
    }
    if (ev.screenX === 0 && ev.screenY === 0) {
      return;
    }
    const outside =
      ev.screenX < this.win.screenX - 40 ||
      ev.screenX > this.win.screenX + this.win.outerWidth + 40 ||
      ev.screenY < this.win.screenY - 40 ||
      ev.screenY > this.win.screenY + this.win.outerHeight + 40;
    if (!outside) {
      return;
    }
    try {
      if (drag.tab.splitview) {
        this.ayWin?._splitView?.removePane(drag.tab);
      }
      this.gBrowser.replaceTabsWithWindow(drag.tab, {
        screenX: Math.max(0, ev.screenX - 100),
        screenY: Math.max(0, ev.screenY - 20),
      });
    } catch (ex) {
      console.warn("AYASCELL TabDrag: detach error:", ex);
    }
  }

  _onTopStripDropCapture(ev) {
    let draggedTab = null;
    try {
      draggedTab = ev.dataTransfer?.mozGetDataAt?.(TAB_DROP_TYPE, 0);
    } catch {}
    if (
      !draggedTab ||
      !this.gBrowser?.isTab?.(draggedTab) ||
      draggedTab.ownerDocument !== this.doc ||
      draggedTab.pinned
    ) {
      return;
    }

    // Case A: Firefox is about to create a new tab group on center drop -> offer Split View vs Tab Group.
    if (draggedTab._dragData?.shouldCreateGroupOnDrop) {
      const dropElement = draggedTab._dragData.dropElement;
      const isTargetTab = this.gBrowser.isTab(dropElement);
      const isTargetSv = this.gBrowser.isSplitViewWrapper(dropElement);
      if (dropElement && (isTargetTab || isTargetSv)) {
        const targetTab = isTargetSv ? dropElement.tabs?.[0] : dropElement;
        if (
          targetTab &&
          this.gBrowser.isTab(targetTab) &&
          targetTab !== draggedTab &&
          !targetTab.pinned &&
          draggedTab.splitview !== dropElement
        ) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          this._cleanupFirefoxDragVisuals(draggedTab, dropElement);
          this.showDropChoice(draggedTab, targetTab, ev.clientX, ev.clientY);
          return;
        }
      }
    }

    // Case B: Center drop of a standalone tab onto a <tab-split-view-wrapper> -> offer Add to Split View vs Group.
    const svWrap = ev.target?.closest?.("tab-split-view-wrapper");
    if (svWrap && !draggedTab.splitview && svWrap.tabs?.length >= 2) {
      const rect = svWrap.getBoundingClientRect();
      if (
        ev.clientX >= rect.left + rect.width * 0.25 &&
        ev.clientX <= rect.right - rect.width * 0.25
      ) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        this._cleanupFirefoxDragVisuals(draggedTab, svWrap);
        this.showDropChoice(draggedTab, svWrap.tabs[0], ev.clientX, ev.clientY);
      }
    }
  }

  destroy() {
    this.closeDropChoice();
    this._clearMarkers();
    for (const fn of this._cleanups) {
      try {
        fn();
      } catch {}
    }
    this._cleanups = [];
    this._bound = false;
  }
}

export const AyascellTabDrag = {
  attach(win, ayWin) {
    return new AyascellTabDragController(win, ayWin);
  },
};
