/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { AppConstants } from "resource://gre/modules/AppConstants.sys.mjs";
import { AyascellI18n } from "resource:///modules/ayascell/AyascellI18n.sys.mjs";

const REGISTRY_VERSION = 2;
const PREF_REGISTRY_VERSION = "ayascell.profiles.registryVersion";
const PREF_SELECTABLE_ENABLED = "browser.profiles.enabled";
const PREF_SELECTABLE_CREATED = "browser.profiles.created";
const PREF_STORE_ID = "toolkit.profiles.storeID";

function normalizePath(p) {
  if (!p) {
    return "";
  }
  let s = String(p).replace(/[\\/]+$/, "");
  return AppConstants.platform === "win" ? s.toLowerCase() : s;
}

function isSubpath(parent, child) {
  const p = normalizePath(parent);
  const c = normalizePath(child);
  const sep = AppConstants.platform === "win" ? "\\" : "/";
  return Boolean(p && c && c !== p && c.startsWith(p + sep));
}

function isValidColor(raw) {
  return /^#[0-9a-fA-F]{6}$/.test(String(raw || "").trim());
}

function sanitizeColor(raw) {
  let s = String(raw || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "#FF6B1A";
}

function sanitizeIcon(raw, fallbackLetter = "P") {
  let s = String(raw || "").trim();
  if (/^svg:[a-z0-9-]{1,20}$/.test(s)) {
    return s;
  }
  return s.slice(0, 2) || String(fallbackLetter || "P").slice(0, 2);
}

function initialIcon(name) {
  return (
    String(name || "P")
      .trim()
      .charAt(0)
      .toUpperCase() || "P"
  );
}

function profileNameOf(profile) {
  try {
    return String(profile.name || "");
  } catch {
    return "";
  }
}

function profileDirOf(profile) {
  try {
    return profile.rootDir.path;
  } catch {
    return "";
  }
}

function makeNsIFile(path) {
  let file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  file.initWithPath(path);
  return file;
}

let readyPromise = null;

export const PROFILE_COLORS = [
  "#FF6B1A",
  "#F59E0B",
  "#10B981",
  "#06B6D4",
  "#3B82F6",
  "#F43F5E",
  "#94A3B8",
];

export const AyascellProfiles = {
  getUAppDataDir() {
    return Services.dirsvc.get("UAppData", Ci.nsIFile).path;
  },

  getRootDir() {
    return PathUtils.join(this.getUAppDataDir(), "AYASCELL");
  },

  getRegistryPath() {
    return PathUtils.join(this.getRootDir(), "profiles.json");
  },

  getCurrentProfileDir() {
    return PathUtils.profileDir || Services.dirsvc.get("ProfD", Ci.nsIFile).path;
  },

  _service() {
    return Cc["@mozilla.org/toolkit/profile-service;1"].getService(
      Ci.nsIToolkitProfileService
    );
  },

  _toolkitProfiles() {
    const out = [];
    const enumerator = this._service().profiles;
    while (enumerator.hasMoreElements()) {
      const item = enumerator.getNext();
      try {
        out.push(item.QueryInterface(Ci.nsIToolkitProfile));
      } catch {
        out.push(item);
      }
    }
    return out;
  },

  _findByDir(dir) {
    const norm = normalizePath(dir);
    if (!norm) {
      return null;
    }
    return (
      this._toolkitProfiles().find(
        profile => normalizePath(profileDirOf(profile)) === norm
      ) || null
    );
  },

  _isAllowedDir(dir) {
    const uapp = this.getUAppDataDir();
    if (!isSubpath(uapp, dir)) {
      return false;
    }
    const norm = normalizePath(dir);
    for (const shared of [
      "Profile Groups",
      "Background Tasks Profiles",
      "Crash Reports",
      "Pending Pings",
    ]) {
      const sharedPath = normalizePath(PathUtils.join(uapp, shared));
      if (norm === sharedPath || isSubpath(sharedPath, dir)) {
        return false;
      }
    }
    const rootNorm = normalizePath(this.getRootDir());
    if (norm === rootNorm) {
      return false;
    }
    return true;
  },

  async _readMetaRegistry() {
    let raw = null;
    try {
      raw = await IOUtils.readJSON(this.getRegistryPath());
    } catch {
      raw = null;
    }
    if (!raw || !Array.isArray(raw.profiles)) {
      return { version: 0, profiles: [], hadLegacy: false };
    }
    if (raw.version === REGISTRY_VERSION) {
      return {
        version: REGISTRY_VERSION,
        profiles: raw.profiles.filter(p => p && p.profileDir),
        hadLegacy: false,
      };
    }
    return {
      version: 1,
      profiles: raw.profiles.filter(p => p && p.profileDir),
      hadLegacy: true,
    };
  },

  async _saveMeta(entries) {
    const root = this.getRootDir();
    await IOUtils.makeDirectory(root, {
      ignoreExisting: true,
      createAncestors: true,
    });
    const registryPath = this.getRegistryPath();
    await IOUtils.writeJSON(
      registryPath,
      { version: REGISTRY_VERSION, profiles: entries },
      { tmpPath: registryPath + ".tmp" }
    );
  },

  async _flush() {
    const service = this._service();
    try {
      await service.asyncFlush();
    } catch {
      try {
        service.flush();
      } catch {
        throw new Error(AyascellI18n.t("profileErrListStale"));
      }
    }
  },

  async _readSelectableRows(storeID) {
    if (!storeID) {
      return [];
    }
    const dbPath = PathUtils.join(
      this.getUAppDataDir(),
      "Profile Groups",
      `${storeID}.sqlite`
    );
    try {
      if (!(await IOUtils.exists(dbPath))) {
        return [];
      }
      const { Sqlite } = ChromeUtils.importESModule(
        "resource://gre/modules/Sqlite.sys.mjs"
      );
      const connection = await Sqlite.openConnection({
        path: dbPath,
        openNotExclusive: true,
      });
      try {
        const rows = await connection.execute("SELECT path, name FROM Profiles;");
        const out = [];
        for (const row of rows) {
          const rel = String(row.getResultByName("path") || "");
          const name = String(row.getResultByName("name") || "");
          if (!rel) {
            continue;
          }
          const dir = PathUtils.join(
            this.getUAppDataDir(),
            ...rel.split(/[\\/]+/).filter(Boolean)
          );
          out.push({ dir, name });
        }
        return out;
      } finally {
        await connection.close();
      }
    } catch (ex) {
      console.warn("AYASCELL: Could not read legacy profile datastore:", ex);
      return [];
    }
  },

  async _originalProfileName() {
    try {
      const l10n = new Localization(["browser/profiles.ftl"], true);
      return String(l10n.formatValueSync("original-profile-name") || "");
    } catch {
      return "";
    }
  },

  _isAutoGeneratedName(name, importedPrefix, origDefaultName) {
    const value = String(name || "").trim();
    if (!value) {
      return true;
    }
    if (origDefaultName && value.toLowerCase() === origDefaultName.toLowerCase()) {
      return true;
    }
    if (value.toLowerCase() === String(importedPrefix || "profil").toLowerCase()) {
      return true;
    }
    if (/^default(?:-|$)/i.test(value)) {
      return true;
    }
    return /^(profil|profile)\s*\d+$/i.test(value);
  },

  async _disableSelectableState() {
    const service = this._service();
    let changed = false;
    const toolkit = this._toolkitProfiles();
    for (const profile of toolkit) {
      try {
        if (profile.storeID) {
          try {
            profile.showProfileSelector = false;
          } catch {}
          profile.storeID = "";
          changed = true;
        }
      } catch {}
    }
    for (const pref of [
      PREF_SELECTABLE_ENABLED,
      PREF_SELECTABLE_CREATED,
      PREF_STORE_ID,
    ]) {
      try {
        if (Services.prefs.prefHasUserValue(pref)) {
          Services.prefs.clearUserPref(pref);
        }
      } catch {}
    }
    try {
      const { SelectableProfileService } = ChromeUtils.importESModule(
        "resource:///modules/profiles/SelectableProfileService.sys.mjs"
      );
      SelectableProfileService.updateEnabledState();
    } catch {}
    if (changed) {
      await this._flush();
    }
    return changed;
  },

  async _removeUnusedLegacyDefaultProfiles() {
    const currentNorm = normalizePath(this.getCurrentProfileDir());
    const candidates = this._toolkitProfiles();
    let removed = false;
    for (const profile of candidates) {
      try {
        const dir = profileDirOf(profile);
        if (!dir || normalizePath(dir) === currentNorm) {
          continue;
        }
        if (profileNameOf(profile) !== "default") {
          continue;
        }
        const leaf = profile.rootDir.leafName || "";
        if (!leaf.endsWith(".default")) {
          continue;
        }
        const children = await IOUtils.getChildren(dir);
        const names = children.map(p => PathUtils.filename(p));
        if (names.some(n => n !== "times.json")) {
          continue;
        }
        profile.remove(false);
        removed = true;
      } catch {}
    }
    return removed;
  },

  async _migrateIfNeeded() {
    let registry = await this._readMetaRegistry();
    let version = 0;
    try {
      version = Services.prefs.getIntPref(PREF_REGISTRY_VERSION, 0);
    } catch {}

    if (!registry.hadLegacy && registry.version === REGISTRY_VERSION) {
      await this._disableSelectableState();
      if (version < REGISTRY_VERSION) {
        Services.prefs.setIntPref(PREF_REGISTRY_VERSION, REGISTRY_VERSION);
      }
      return;
    }

    const service = this._service();
    const currentDir = this.getCurrentProfileDir();
    const currentNorm = normalizePath(currentDir);
    let storeID = "";
    try {
      storeID =
        (service.currentProfile && service.currentProfile.storeID) ||
        Services.prefs.getStringPref(PREF_STORE_ID, "");
    } catch {
      storeID = "";
    }
    const dbRows = await this._readSelectableRows(storeID);
    const origDefaultName = await this._originalProfileName();
    const importedPrefix = AyascellI18n.t("importedProfile");
    const personalName = AyascellI18n.t("defaultPersonal");

    let dirty = await this._disableSelectableState();
    if (await this._removeUnusedLegacyDefaultProfiles()) {
      dirty = true;
    }

    const legacyEntries = registry.profiles;
    const legacyByDir = new Map();
    for (const entry of legacyEntries) {
      legacyByDir.set(normalizePath(entry.profileDir), entry);
    }
    const metaByDir = new Map(legacyByDir);
    const dbByDir = new Map();
    for (const row of dbRows) {
      if (row.dir) {
        dbByDir.set(normalizePath(row.dir), row);
      }
    }

    const existingByDir = new Map();
    for (const profile of this._toolkitProfiles()) {
      const dir = profileDirOf(profile);
      if (dir) {
        existingByDir.set(normalizePath(dir), profile);
      }
    }

    const orderedDirs = [];
    const seenDirs = new Set();
    const addDir = dir => {
      const norm = normalizePath(dir);
      if (!norm || seenDirs.has(norm)) {
        return;
      }
      seenDirs.add(norm);
      orderedDirs.push({ dir, norm });
    };
    for (const entry of legacyEntries) {
      addDir(entry.profileDir);
    }
    for (const row of dbRows) {
      addDir(row.dir);
    }
    for (const [norm, profile] of existingByDir.entries()) {
      addDir(profileDirOf(profile) || norm);
    }
    if (!seenDirs.has(currentNorm)) {
      addDir(currentDir);
    }

    const plan = [];
    const usedNames = new Set();
    const reserveName = (base, isCurrent) => {
      let name = String(base || "").trim().slice(0, 48) || personalName;
      if (usedNames.has(name.toLocaleLowerCase())) {
        if (isCurrent && name === personalName) {
          let n = 2;
          while (usedNames.has(`${name} ${n}`.toLocaleLowerCase())) {
            n++;
          }
          name = `${name} ${n}`;
        } else {
          let n = 2;
          const root = name;
          while (usedNames.has(`${name} ${n}`.toLocaleLowerCase())) {
            n++;
          }
          name = `${root} ${n}`;
        }
      }
      usedNames.add(name.toLocaleLowerCase());
      return name;
    };

    let order = 0;
    for (const { dir, norm } of orderedDirs) {
      const existing = existingByDir.get(norm) || null;
      const legacy = legacyByDir.get(norm) || null;
      const dbRow = dbByDir.get(norm) || null;
      const isCurrent = norm === currentNorm;
      const existsOnDisk = await IOUtils.exists(dir);
      if (!existing) {
        if (!existsOnDisk || !this._isAllowedDir(dir)) {
          continue;
        }
      }
      const legacyName = String(legacy && legacy.name ? legacy.name : "").trim();
      const dbName = String(dbRow && dbRow.name ? dbRow.name : "").trim();
      const dbCustom =
        dbName &&
        !this._isAutoGeneratedName(dbName, importedPrefix, origDefaultName)
          ? dbName
          : "";
      const toolkitName = existing ? profileNameOf(existing) : "";
      let desiredName;
      if (isCurrent) {
        desiredName =
          legacyName ||
          dbCustom ||
          (toolkitName &&
          !this._isAutoGeneratedName(toolkitName, importedPrefix, origDefaultName)
            ? toolkitName
            : "") ||
          personalName;
      } else {
        desiredName =
          dbCustom ||
          legacyName ||
          dbName ||
          (toolkitName &&
          !this._isAutoGeneratedName(toolkitName, importedPrefix, origDefaultName)
            ? toolkitName
            : "") ||
          `${importedPrefix} ${order + 1}`;
      }
      const name = reserveName(desiredName, isCurrent);
      const metaSrc = legacy || metaByDir.get(norm) || {};
      const icon = metaSrc.icon
        ? sanitizeIcon(metaSrc.icon, initialIcon(name))
        : initialIcon(name);
      const accentColor =
        metaSrc.accentColor && isValidColor(metaSrc.accentColor)
          ? sanitizeColor(metaSrc.accentColor)
          : PROFILE_COLORS[plan.length % PROFILE_COLORS.length];
      plan.push({
        dir,
        norm,
        existing,
        name,
        icon,
        accentColor,
        archived: metaSrc.archived === true,
        order: order++,
      });
    }

    for (const item of plan) {
      if (!item.existing) {
        continue;
      }
      if (profileNameOf(item.existing) !== item.name) {
        try {
          item.existing.name = item.name;
          dirty = true;
        } catch {}
      }
    }
    for (const item of plan) {
      if (item.existing) {
        continue;
      }
      try {
        const created = service.createProfile(
          makeNsIFile(item.dir),
          item.name,
          "ayascell-migration"
        );
        item.existing = created;
        dirty = true;
      } catch {}
    }

    const metaEntries = [];
    for (const item of plan) {
      if (!item.existing) {
        continue;
      }
      const realDir = profileDirOf(item.existing) || item.dir;
      metaEntries.push({
        profileDir: realDir,
        icon: item.icon,
        accentColor: item.accentColor,
        archived: item.archived,
      });
    }
    await this._saveMeta(metaEntries);
    if (dirty) {
      await this._flush();
    }
    Services.prefs.setIntPref(PREF_REGISTRY_VERSION, REGISTRY_VERSION);
  },

  async _ensureReady() {
    if (!readyPromise) {
      readyPromise = this._migrateIfNeeded().catch(ex => {
        readyPromise = null;
        console.error("AYASCELL: Profile migration failed:", ex);
      });
    }
    await readyPromise;
  },

  _toEntry({ id, name, icon, accentColor, profileDir, order, archived }) {
    const cleanName = String(name || "").trim() || AyascellI18n.t("importedProfile");
    return {
      id,
      name: cleanName,
      icon: sanitizeIcon(icon, initialIcon(cleanName)),
      accentColor: sanitizeColor(accentColor),
      profileDir,
      order,
      archived: Boolean(archived),
    };
  },

  async load() {
    await this._ensureReady();
    let meta;
    try {
      meta = await this._readMetaRegistry();
    } catch {
      meta = { profiles: [] };
    }
    const metaByDir = new Map();
    for (const entry of meta.profiles) {
      if (entry && entry.profileDir) {
        metaByDir.set(normalizePath(entry.profileDir), entry);
      }
    }
    const curDir = this.getCurrentProfileDir();
    const curNorm = normalizePath(curDir);
    const out = [];
    let hasCurrent = false;
    let order = 0;
    for (const profile of this._toolkitProfiles()) {
      const dir = profileDirOf(profile);
      if (!dir) {
        continue;
      }
      const norm = normalizePath(dir);
      const isCurrent = norm === curNorm;
      if (isCurrent) {
        hasCurrent = true;
      }
      const m = metaByDir.get(norm) || {};
      out.push(
        this._toEntry({
          id: dir,
          name: profileNameOf(profile),
          icon: m.icon,
          accentColor: m.accentColor || PROFILE_COLORS[order % PROFILE_COLORS.length],
          profileDir: dir,
          order: order++,
          archived: m.archived === true,
        })
      );
    }
    if (!hasCurrent) {
      const m = metaByDir.get(curNorm) || {};
      out.unshift(
        this._toEntry({
          id: curDir,
          name: m.name || AyascellI18n.t("defaultPersonal"),
          icon: m.icon,
          accentColor: m.accentColor,
          profileDir: curDir,
          order: 0,
          archived: false,
        })
      );
      out.forEach((entry, index) => {
        entry.order = index;
      });
    }
    return out;
  },

  isCurrent(profile) {
    if (!profile?.profileDir) {
      return false;
    }
    return (
      normalizePath(profile.profileDir) ===
      normalizePath(this.getCurrentProfileDir())
    );
  },

  async create({ name, icon, accentColor }) {
    const cleanName = String(name || "").trim().slice(0, 48);
    if (!cleanName) {
      throw new Error(AyascellI18n.t("profileErrNameEmpty"));
    }
    const lower = cleanName.toLocaleLowerCase();
    for (const profile of this._toolkitProfiles()) {
      if (profileNameOf(profile).toLocaleLowerCase() === lower) {
        throw new Error(AyascellI18n.t("profileErrNameExists"));
      }
    }
    const service = this._service();
    let profile;
    try {
      profile = service.createProfile(null, cleanName, "ayascell");
    } catch {
      throw new Error(AyascellI18n.t("profileErrCreate"));
    }
    const dir = profileDirOf(profile);
    if (!dir) {
      throw new Error(AyascellI18n.t("profileErrCreate"));
    }
    const meta = await this._readMetaRegistry();
    const entry = {
      profileDir: dir,
      icon: sanitizeIcon(icon, initialIcon(cleanName)),
      accentColor:
        accentColor && isValidColor(accentColor)
          ? sanitizeColor(accentColor)
          : PROFILE_COLORS[meta.profiles.length % PROFILE_COLORS.length],
      archived: false,
    };
    meta.profiles.push(entry);
    await this._saveMeta(meta.profiles);
    await this._flush();
    return this._toEntry({
      id: dir,
      name: profileNameOf(profile) || cleanName,
      icon: entry.icon,
      accentColor: entry.accentColor,
      profileDir: dir,
      order: meta.profiles.length - 1,
      archived: false,
    });
  },

  async update(id, patch) {
    const dir = String(id || "").trim();
    const norm = normalizePath(dir);
    if (!norm) {
      throw new Error(AyascellI18n.t("profileNotFound"));
    }
    const profile = this._findByDir(dir);
    const isCurrent = norm === normalizePath(this.getCurrentProfileDir());
    if (!profile && !isCurrent) {
      throw new Error(AyascellI18n.t("profileNotFound"));
    }
    const meta = await this._readMetaRegistry();
    let entry = meta.profiles.find(
      item => normalizePath(item.profileDir) === norm
    );
    if (!entry) {
      entry = {
        profileDir: profile ? profileDirOf(profile) : this.getCurrentProfileDir(),
        icon: "",
        accentColor: PROFILE_COLORS[meta.profiles.length % PROFILE_COLORS.length],
        archived: false,
      };
      meta.profiles.push(entry);
    }
    let nameChanged = false;
    let finalName = profile ? profileNameOf(profile) : entry.name || "";
    if (patch.name !== undefined) {
      const cleanName = String(patch.name || "").trim().slice(0, 48);
      if (!cleanName) {
        throw new Error(AyascellI18n.t("profileErrNameEmpty"));
      }
      const lower = cleanName.toLocaleLowerCase();
      for (const other of this._toolkitProfiles()) {
        if (profile && normalizePath(profileDirOf(other)) === norm) {
          continue;
        }
        if (profileNameOf(other).toLocaleLowerCase() === lower) {
          throw new Error(AyascellI18n.t("profileErrNameExists"));
        }
      }
      finalName = cleanName;
      if (profile) {
        if (profileNameOf(profile) !== cleanName) {
          profile.name = cleanName;
          nameChanged = true;
        }
      } else {
        entry.name = cleanName;
      }
    }
    if (patch.icon !== undefined) {
      entry.icon = sanitizeIcon(patch.icon, initialIcon(finalName));
    }
    if (!entry.icon) {
      entry.icon = initialIcon(finalName);
    }
    if (patch.accentColor !== undefined) {
      entry.accentColor = sanitizeColor(patch.accentColor);
    }
    await this._saveMeta(meta.profiles);
    if (nameChanged) {
      await this._flush();
    }
    return this._toEntry({
      id: dir,
      name: finalName,
      icon: entry.icon,
      accentColor: entry.accentColor,
      profileDir: entry.profileDir,
      order: meta.profiles.indexOf(entry),
      archived: entry.archived === true,
    });
  },

  async setArchived(id, archived) {
    const dir = String(id || "").trim();
    const norm = normalizePath(dir);
    if (!norm) {
      throw new Error(AyascellI18n.t("profileNotFound"));
    }
    if (
      archived &&
      norm === normalizePath(this.getCurrentProfileDir())
    ) {
      throw new Error(AyascellI18n.t("profileErrArchiveCurrent"));
    }
    const profile = this._findByDir(dir);
    const meta = await this._readMetaRegistry();
    let entry = meta.profiles.find(
      item => normalizePath(item.profileDir) === norm
    );
    if (!entry) {
      if (!profile) {
        throw new Error(AyascellI18n.t("profileNotFound"));
      }
      entry = {
        profileDir: profileDirOf(profile) || dir,
        icon: initialIcon(profileNameOf(profile)),
        accentColor: PROFILE_COLORS[meta.profiles.length % PROFILE_COLORS.length],
        archived: false,
      };
      meta.profiles.push(entry);
    }
    entry.archived = Boolean(archived);
    await this._saveMeta(meta.profiles);
    return entry;
  },

  async deleteProfile(id, { deleteData = false } = {}) {
    const dir = String(id || "").trim();
    const norm = normalizePath(dir);
    if (!norm) {
      throw new Error(AyascellI18n.t("profileNotFound"));
    }
    const curNorm = normalizePath(this.getCurrentProfileDir());
    if (norm === curNorm) {
      throw new Error(AyascellI18n.t("profileErrCurrent"));
    }
    const profile = this._findByDir(dir);
    if (!profile) {
      throw new Error(AyascellI18n.t("profileNotFound"));
    }
    if (!deleteData) {
      await this.setArchived(dir, true);
      return { archived: true, deletedData: false };
    }
    const realDir = profileDirOf(profile) || dir;
    if (!this._isAllowedDir(realDir)) {
      throw new Error(AyascellI18n.t("profileErrOutsideData"));
    }
    try {
      const lock = profile.lock({});
      try {
        lock.unlock();
      } catch {}
    } catch {
      throw new Error(AyascellI18n.t("profileErrInUse"));
    }
    try {
      profile.remove(true);
    } catch {
      throw new Error(AyascellI18n.t("profileErrInUse"));
    }
    await this._flush();
    const meta = await this._readMetaRegistry();
    const next = meta.profiles.filter(
      item => normalizePath(item.profileDir) !== norm
    );
    await this._saveMeta(next);
    return { archived: false, deletedData: true };
  },

  launch(profile) {
    if (!profile?.profileDir || this.isCurrent(profile)) {
      return false;
    }
    let exe = Services.dirsvc.get("XREExeF", Ci.nsIFile);
    let process = Cc["@mozilla.org/process/util;1"].createInstance(
      Ci.nsIProcess
    );
    process.init(exe);
    let args = ["--profile", profile.profileDir, "--no-remote", "-purgecaches"];
    process.run(false, args, args.length);
    return true;
  },
};
