/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { ContextualIdentityService } from "resource://gre/modules/ContextualIdentityService.sys.mjs";
import { clearTimeout, setTimeout } from "resource://gre/modules/Timer.sys.mjs";
import { AyascellI18n } from "resource:///modules/ayascell/AyascellI18n.sys.mjs";

const PREF_WORKSPACES = "ayascell.workspaces.v2.json";
const PREF_ACTIVE_ID = "ayascell.workspaces.activeId";
const PREF_CONTAINERS_PRUNED = "ayascell.containers.pruned";

export const WORKSPACE_COLORS = [
  "#FF6B1A",
  "#6366F1",
  "#3B82F6",
  "#A855F7",
  "#10B981",
  "#06B6D4",
  "#F43F5E",
  "#8B95A5",
];

const HEX_TO_CONTAINER_COLOR = {
  "#6366f1": "purple",
  "#3b82f6": "blue",
  "#a855f7": "purple",
  "#10b981": "green",
  "#06b6d4": "cyan",
  "#f43f5e": "pink",
  "#ff6b1a": "orange",
  "#f59e0b": "yellow",
  "#8b95a5": "gray",
  "#94a3b8": "gray",
};

function sanitizeColor(raw) {
  let s = String(raw || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : "#FF6B1A";
}

function sanitizeIcon(raw, fallbackLetter = "W") {
  let s = String(raw || "").trim();
  if (/^svg:[a-z0-9-]{1,20}$/.test(s)) {
    return s;
  }
  return s.slice(0, 2) || String(fallbackLetter || "W").slice(0, 2);
}

function toContainerColor(hex) {
  return HEX_TO_CONTAINER_COLOR[String(hex || "").toLowerCase()] || "orange";
}

function makeSlug(name) {
  return (
    String(name || "ws")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 20) || "ws"
  );
}

function makeId(name) {
  return `${makeSlug(name)}-${Math.random().toString(36).slice(2, 8)}`;
}

function saveList(list) {
  let ordered = [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  ordered.forEach((ws, i) => {
    ws.order = i;
  });
  Services.prefs.setStringPref(PREF_WORKSPACES, JSON.stringify(ordered));
  return ordered;
}

function parseStoredList(raw) {
  if (!raw) {
    return null;
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Empty workspaces pref.");
  }
  return parsed
    .filter(ws => ws && typeof ws === "object" && ws.id)
    .map((ws, i) => ({
      id: String(ws.id),
      name: String(ws.name || "Workspace").slice(0, 48),
      icon: sanitizeIcon(
        ws.icon,
        String(ws.name || "W").charAt(0).toUpperCase()
      ),
      accentColor: sanitizeColor(ws.accentColor),
      userContextId: Number.isInteger(ws.userContextId)
        ? ws.userContextId
        : 0,
      order: Number.isFinite(ws.order) ? ws.order : i,
      archived: Boolean(ws.archived),
      createdAt: ws.createdAt || new Date().toISOString(),
    }))
    .sort((a, b) => a.order - b.order);
}

/**
 * Tier-2 Workspaces scoped under the active Firefox User Profile.
 * - Default Workspace ("Home") uses userContextId = 0.
 * - Every extra Workspace owns a dedicated ContextualIdentityService container
 *   for isolated cookies, logins, LocalStorage, and IndexedDB inside the SAME window.
 * - Password Manager (LoginManager), extensions, bookmarks, and history remain
 *   scoped to the Tier-1 User Profile (AyascellProfiles.sys.mjs).
 */
export const AyascellWorkspaces = {
  pruneOrphanDefaultContainers(existingList = null) {
    try {
      ContextualIdentityService.ensureDataReady();
    } catch {
      return;
    }
    let list = existingList;
    if (!Array.isArray(list)) {
      try {
        list = parseStoredList(Services.prefs.getStringPref(PREF_WORKSPACES, "")) || [];
      } catch {
        list = [];
      }
    }
    const wsByUcid = new Map();
    for (const ws of list) {
      if (ws.userContextId > 0) {
        wsByUcid.set(ws.userContextId, ws);
      }
    }
    for (const ident of [...ContextualIdentityService.getPublicIdentities()]) {
      const ucid = ident.userContextId;
      if (!wsByUcid.has(ucid)) {
        if (typeof ident.l10nId === "string" && ident.l10nId.startsWith("user-context-")) {
          try {
            ContextualIdentityService.remove(ucid);
          } catch {}
        }
      } else if (typeof ident.name === "string" && ident.name.startsWith("AYASCELL: ")) {
        const ws = wsByUcid.get(ucid);
        try {
          ContextualIdentityService.update(
            ucid,
            ws.name,
            "circle",
            toContainerColor(ws.accentColor)
          );
        } catch {}
      }
    }
    try {
      Services.prefs.setBoolPref(PREF_CONTAINERS_PRUNED, true);
    } catch {}
  },

  list() {
    let raw = Services.prefs.getStringPref(PREF_WORKSPACES, "");
    if (!raw) {
      try {
        ContextualIdentityService.ensureDataReady();
      } catch {}
      // Remove Firefox's 4 built-in orphan containers before seeding only the default Home Workspace.
      this.pruneOrphanDefaultContainers([]);
      const now = new Date().toISOString();
      const seeded = [
        {
          id: "default",
          name: AyascellI18n.t("defaultWorkspace"),
          icon: "svg:home",
          accentColor: "#FF6B1A",
          userContextId: 0,
          order: 0,
          archived: false,
          createdAt: now,
        },
      ];
      return saveList(seeded);
    }
    try {
      return parseStoredList(raw);
    } catch {
      Services.prefs.clearUserPref(PREF_WORKSPACES);
      return this.list();
    }
  },

  getActiveId() {
    let list = this.list();
    let stored = Services.prefs.getStringPref(PREF_ACTIVE_ID, "");
    if (stored && list.some(ws => ws.id === stored && !ws.archived)) {
      return stored;
    }
    let fallback = list.find(ws => !ws.archived) || list[0];
    Services.prefs.setStringPref(PREF_ACTIVE_ID, fallback.id);
    return fallback.id;
  },

  setActiveId(id) {
    Services.prefs.setStringPref(PREF_ACTIVE_ID, String(id));
  },

  getById(id) {
    return this.list().find(ws => ws.id === id) || null;
  },

  create({ name, icon, accentColor }) {
    let cleanName = String(name || "").trim().slice(0, 48);
    if (!cleanName) {
      throw new Error("Çalışma alanı adı boş olamaz / Name cannot be empty.");
    }
    let color = sanitizeColor(accentColor);
    ContextualIdentityService.ensureDataReady();
    let identity = ContextualIdentityService.create(
      cleanName,
      "circle",
      toContainerColor(color)
    );
    let list = this.list();
    let ws = {
      id: makeId(cleanName),
      name: cleanName,
      icon: sanitizeIcon(icon, cleanName.charAt(0).toUpperCase() || "W"),
      accentColor: color,
      userContextId: identity.userContextId,
      order: list.length,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    list.push(ws);
    saveList(list);
    return ws;
  },

  update(id, patch) {
    let list = this.list();
    let ws = list.find(item => item.id === id);
    if (!ws) {
      throw new Error("Workspace not found.");
    }
    if (patch.name !== undefined) {
      let cleanName = String(patch.name).trim().slice(0, 48);
      if (!cleanName) {
        throw new Error("Çalışma alanı adı boş olamaz / Name cannot be empty.");
      }
      ws.name = cleanName;
    }
    if (patch.icon !== undefined) {
      ws.icon = sanitizeIcon(patch.icon, ws.name.charAt(0).toUpperCase() || "W");
    }
    if (patch.accentColor !== undefined) {
      ws.accentColor = sanitizeColor(patch.accentColor);
    }
    if (ws.userContextId > 0) {
      try {
        ContextualIdentityService.ensureDataReady();
        ContextualIdentityService.update(
          ws.userContextId,
          ws.name,
          "circle",
          toContainerColor(ws.accentColor)
        );
      } catch {}
    }
    saveList(list);
    return ws;
  },

  move(id, delta) {
    let list = this.list();
    let idx = list.findIndex(item => item.id === id);
    if (idx < 0) {
      return list;
    }
    let target = idx + (delta < 0 ? -1 : 1);
    if (target < 0 || target >= list.length) {
      return list;
    }
    [list[idx], list[target]] = [list[target], list[idx]];
    return saveList(list);
  },

  setArchived(id, archived) {
    let list = this.list();
    let ws = list.find(item => item.id === id);
    if (!ws) {
      throw new Error("Workspace not found.");
    }
    if (archived) {
      let remaining = list.filter(item => item.id !== id && !item.archived);
      if (remaining.length === 0) {
        throw new Error("Son aktif çalışma alanı arşivlenemez.");
      }
    }
    ws.archived = Boolean(archived);
    saveList(list);
    return ws;
  },

  async deleteWorkspace(id, { deleteData = false } = {}) {
    let list = this.list();
    let ws = list.find(item => item.id === id);
    if (!ws) {
      throw new Error("Workspace not found.");
    }
    let otherActive = list.filter(item => item.id !== id && !item.archived);
    if (otherActive.length === 0) {
      throw new Error("Son aktif çalışma alanı silinemez.");
    }
    if (!deleteData) {
      ws.archived = true;
      saveList(list);
      return { archived: true, deletedData: false, fallbackId: otherActive[0].id };
    }

    if (ws.userContextId > 0) {
      try {
        ContextualIdentityService.ensureDataReady();
      } catch {}
      await new Promise(resolve => {
        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        };
        const timer = setTimeout(finish, 1500);
        try {
          Services.clearData.deleteDataFromOriginAttributesPattern(
            { userContextId: ws.userContextId },
            { onDataDeleted: finish }
          );
        } catch {
          finish();
        }
      });
      try {
        ContextualIdentityService.remove(ws.userContextId);
      } catch {}
    }

    saveList(list.filter(item => item.id !== id));
    return { archived: false, deletedData: true, fallbackId: otherActive[0].id };
  },
};
