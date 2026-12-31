/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const PREF_KEY = "ayascell.quickapps.json";

const DEFAULT_APPS = [
  {
    id: "discord",
    name: "Discord",
    url: "https://discord.com/app",
    favicon: "https://discord.com/assets/favicon.ico",
    icon: "D",
    color: "#5865F2",
    pinned: true,
    hidden: false,
    zoom: 0.9,
    mobileUA: false,
  },
  {
    id: "telegram",
    name: "Telegram",
    url: "https://web.telegram.org/",
    favicon: "https://web.telegram.org/favicon.ico",
    icon: "T",
    color: "#229ED9",
    pinned: true,
    hidden: false,
    zoom: 0.95,
    mobileUA: false,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    url: "https://web.whatsapp.com/",
    favicon: "https://web.whatsapp.com/favicon.ico",
    icon: "W",
    color: "#25D366",
    pinned: false,
    hidden: false,
    zoom: 0.75,
    mobileUA: false,
  },
  {
    id: "spotify",
    name: "Spotify",
    url: "https://open.spotify.com/",
    favicon: "https://open.spotify.com/favicon.ico",
    icon: "S",
    color: "#1DB954",
    pinned: false,
    hidden: false,
    zoom: 0.85,
    mobileUA: false,
  },
  {
    id: "gmail",
    name: "Gmail",
    url: "https://mail.google.com/",
    favicon: "https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico",
    icon: "M",
    color: "#EA4335",
    pinned: false,
    hidden: false,
    zoom: 0.9,
    mobileUA: false,
  },
];

const DEFAULT_BY_ID = new Map(DEFAULT_APPS.map(a => [a.id, a]));

function makeId(name) {
  let slug =
    String(name || "app")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "app";
  let rand = Math.random().toString(36).slice(2, 8);
  return `${slug}-${rand}`;
}

export function validateQuickAppUrl(rawUrl) {
  let trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    throw new Error("URL boş olamaz / URL cannot be empty.");
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    trimmed = "https://" + trimmed;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Geçersiz URL / Invalid URL format.");
  }
  if (parsed.protocol === "https:") {
    return parsed.href;
  }
  if (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return parsed.href;
  }
  throw new Error("Yalnızca https:// URL (veya http://localhost) kullanılabilir.");
}

function defaultFaviconForUrl(url, id = "") {
  const known = DEFAULT_BY_ID.get(id);
  if (known?.favicon) {
    return known.favicon;
  }
  try {
    return `${new URL(url).origin}/favicon.ico`;
  } catch {
    return "";
  }
}

function sanitizeFaviconUrl(raw, fallbackUrl, id = "") {
  let s = String(raw || "").trim();
  if (!s) {
    return defaultFaviconForUrl(fallbackUrl, id);
  }
  try {
    return validateQuickAppUrl(s);
  } catch {
    return defaultFaviconForUrl(fallbackUrl, id);
  }
}

function clampZoom(val, fallback = 1.0) {
  const n = Number(val);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.round(Math.max(0.5, Math.min(1.5, n)) * 100) / 100;
}

function sanitizeColor(raw) {
  let s = String(raw || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "#FF6B1A";
}

function sanitizeApp(item, index) {
  if (!item || typeof item !== "object") {
    return null;
  }
  let url;
  try {
    url = validateQuickAppUrl(item.url);
  } catch {
    return null;
  }
  let id = String(item.id || makeId(item.name));
  let known = DEFAULT_BY_ID.get(id);
  let name = String(item.name || "App").trim().slice(0, 48) || "App";
  let icon = String(item.icon || name.charAt(0)).trim().slice(0, 2) || "A";
  let defaultZoom = known ? known.zoom : url.includes("web.whatsapp.com") ? 0.75 : 1.0;
  return {
    id,
    name,
    url,
    favicon: sanitizeFaviconUrl(item.favicon, url, id),
    icon,
    color: sanitizeColor(item.color),
    pinned: Boolean(item.pinned),
    hidden: Boolean(item.hidden),
    zoom: item.zoom !== undefined ? clampZoom(item.zoom, defaultZoom) : defaultZoom,
    mobileUA: Boolean(item.mobileUA),
    order: Number.isFinite(item.order) ? item.order : index,
  };
}

function sortApps(apps) {
  return apps.sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return a.order - b.order;
  });
}

function normalizeOrders(apps) {
  sortApps(apps);
  apps.forEach((app, i) => {
    app.order = i;
  });
  return apps;
}

export const AyascellQuickApps = {
  _save(apps) {
    normalizeOrders(apps);
    Services.prefs.setStringPref(PREF_KEY, JSON.stringify(apps));
    return apps;
  },

  list() {
    let raw = Services.prefs.getStringPref(PREF_KEY, "");
    if (!raw) {
      let seeded = DEFAULT_APPS.map((a, i) => ({ ...a, order: i }));
      return this._save(seeded);
    }
    try {
      let parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error("Invalid Quick Apps pref.");
      }
      let needsMigration = parsed.some(
        item => item && (item.favicon === undefined || item.zoom === undefined || item.mobileUA === undefined)
      );
      let clean = parsed
        .map((item, i) => sanitizeApp(item, i))
        .filter(Boolean);
      if (needsMigration) {
        return this._save(clean);
      }
      return sortApps(clean);
    } catch {
      let seeded = DEFAULT_APPS.map((a, i) => ({ ...a, order: i }));
      return this._save(seeded);
    }
  },

  add({ name, url, favicon = "", icon, color, pinned = false, zoom, mobileUA = false }) {
    let apps = this.list();
    let validUrl = validateQuickAppUrl(url);
    let cleanName = String(name || "").trim().slice(0, 48);
    if (!cleanName) {
      throw new Error("Uygulama adı boş olamaz / App name cannot be empty.");
    }
    let defaultZoom = validUrl.includes("web.whatsapp.com") ? 0.75 : 1.0;
    let app = {
      id: makeId(cleanName),
      name: cleanName,
      url: validUrl,
      favicon: sanitizeFaviconUrl(favicon, validUrl),
      icon: String(icon || cleanName.charAt(0).toUpperCase()).trim().slice(0, 2) || "A",
      color: sanitizeColor(color),
      pinned: Boolean(pinned),
      hidden: false,
      zoom: zoom !== undefined ? clampZoom(zoom, defaultZoom) : defaultZoom,
      mobileUA: Boolean(mobileUA),
      order: apps.length,
    };
    apps.push(app);
    this._save(apps);
    return app;
  },

  update(id, patch) {
    let apps = this.list();
    let app = apps.find(a => a.id === id);
    if (!app) {
      throw new Error("Quick App not found.");
    }
    if (patch.name !== undefined) {
      let cleanName = String(patch.name).trim().slice(0, 48);
      if (!cleanName) {
        throw new Error("Uygulama adı boş olamaz / App name cannot be empty.");
      }
      app.name = cleanName;
    }
    if (patch.url !== undefined) {
      app.url = validateQuickAppUrl(patch.url);
    }
    if (patch.favicon !== undefined) {
      app.favicon = sanitizeFaviconUrl(patch.favicon, app.url, app.id);
    } else if (patch.url !== undefined && !DEFAULT_BY_ID.has(app.id)) {
      app.favicon = defaultFaviconForUrl(app.url, app.id);
    }
    if (patch.icon !== undefined) {
      app.icon = String(patch.icon).trim().slice(0, 2) || app.name.charAt(0).toUpperCase();
    }
    if (patch.color !== undefined) {
      app.color = sanitizeColor(patch.color);
    }
    if (patch.pinned !== undefined) {
      app.pinned = Boolean(patch.pinned);
    }
    if (patch.hidden !== undefined) {
      app.hidden = Boolean(patch.hidden);
    }
    if (patch.zoom !== undefined) {
      app.zoom = clampZoom(patch.zoom, app.zoom ?? 1.0);
    }
    if (patch.mobileUA !== undefined) {
      app.mobileUA = Boolean(patch.mobileUA);
    }
    this._save(apps);
    return app;
  },

  remove(id) {
    let apps = this.list().filter(a => a.id !== id);
    this._save(apps);
    return apps;
  },

  move(id, delta) {
    let apps = this.list();
    let idx = apps.findIndex(a => a.id === id);
    if (idx < 0) {
      return apps;
    }
    let target = idx + (delta < 0 ? -1 : 1);
    if (target < 0 || target >= apps.length) {
      return apps;
    }
    if (apps[idx].pinned !== apps[target].pinned) {
      return apps;
    }
    [apps[idx], apps[target]] = [apps[target], apps[idx]];
    apps.forEach((app, i) => {
      app.order = i;
    });
    this._save(apps);
    return apps;
  },

  togglePin(id) {
    let apps = this.list();
    let app = apps.find(a => a.id === id);
    if (!app) {
      return apps;
    }
    app.pinned = !app.pinned;
    this._save(apps);
    return apps;
  },

  toggleHide(id) {
    let apps = this.list();
    let app = apps.find(a => a.id === id);
    if (!app) {
      return apps;
    }
    app.hidden = !app.hidden;
    this._save(apps);
    return apps;
  },
};
