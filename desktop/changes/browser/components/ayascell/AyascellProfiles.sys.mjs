/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { AppConstants } from "resource://gre/modules/AppConstants.sys.mjs";
import { AyascellI18n } from "resource:///modules/ayascell/AyascellI18n.sys.mjs";

const REGISTRY_VERSION = 1;

function normalizePath(p) {
  if (!p) {
    return "";
  }
  let s = String(p).replace(/[\\/]+$/, "");
  return AppConstants.platform === "win" ? s.toLowerCase() : s;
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

function makeSlug(name) {
  return (
    String(name || "profile")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "profile"
  );
}

function makeId(name) {
  let rand = Math.random().toString(36).slice(2, 8);
  return `${makeSlug(name)}-${rand}`;
}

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
  getRootDir() {
    let appData = Services.dirsvc.get("UAppData", Ci.nsIFile).path;
    return PathUtils.join(appData, "AYASCELL");
  },

  getProfilesDir() {
    return PathUtils.join(this.getRootDir(), "Profiles");
  },

  getRegistryPath() {
    return PathUtils.join(this.getRootDir(), "profiles.json");
  },

  getCurrentProfileDir() {
    return PathUtils.profileDir || Services.dirsvc.get("ProfD", Ci.nsIFile).path;
  },

  async _ensureDirs() {
    await IOUtils.makeDirectory(this.getRootDir(), {
      ignoreExisting: true,
      createAncestors: true,
    });
    await IOUtils.makeDirectory(this.getProfilesDir(), {
      ignoreExisting: true,
      createAncestors: true,
    });
  },

  async save(profiles) {
    await this._ensureDirs();
    let registryPath = this.getRegistryPath();
    let ordered = [...profiles].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    ordered.forEach((p, i) => {
      p.order = i;
    });
    await IOUtils.writeJSON(
      registryPath,
      { version: REGISTRY_VERSION, profiles: ordered },
      { tmpPath: registryPath + ".tmp" }
    );
    return ordered;
  },

  async load() {
    await this._ensureDirs();
    let registryPath = this.getRegistryPath();
    let raw = [];
    let dirty = false;
    try {
      let existing = await IOUtils.readJSON(registryPath);
      if (existing && Array.isArray(existing.profiles)) {
        raw = existing.profiles.filter(
          p => p && typeof p === "object" && p.id && p.profileDir
        );
      }
    } catch {
      dirty = true;
    }

    // Automatically drop deleted / nonexistent profile directories.
    let list = [];
    for (const p of raw) {
      if (this.isCurrent(p)) {
        list.push(p);
        continue;
      }
      try {
        if (await IOUtils.exists(p.profileDir)) {
          list.push(p);
        } else {
          dirty = true;
        }
      } catch {
        dirty = true;
      }
    }

    let currentDir = this.getCurrentProfileDir();
    let currentNorm = normalizePath(currentDir);
    if (!list.find(p => normalizePath(p.profileDir) === currentNorm)) {
      let idx = list.length;
      let defaultName =
        idx === 0
          ? AyascellI18n.t("defaultPersonal")
          : `${AyascellI18n.t("importedProfile")} ${idx + 1}`;
      list.push({
        id: makeId("profile"),
        name: defaultName,
        icon: defaultName.charAt(0).toUpperCase() || "P",
        accentColor: PROFILE_COLORS[idx % PROFILE_COLORS.length],
        profileDir: currentDir,
        order: idx,
        archived: false,
        createdAt: new Date().toISOString(),
      });
      dirty = true;
    }

    if (dirty || !(await IOUtils.exists(registryPath))) {
      list = await this.save(list);
    } else {
      list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    return list;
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
    let cleanName = String(name || "").trim().slice(0, 48);
    if (!cleanName) {
      throw new Error("Profil adı boş olamaz / Profile name cannot be empty.");
    }
    let list = await this.load();
    let id = makeId(cleanName);
    let profileDir = PathUtils.join(this.getProfilesDir(), id);
    await IOUtils.makeDirectory(profileDir, {
      ignoreExisting: true,
      createAncestors: true,
    });
    let profile = {
      id,
      name: cleanName,
      icon: sanitizeIcon(icon, cleanName.charAt(0).toUpperCase() || "P"),
      accentColor: sanitizeColor(accentColor),
      profileDir,
      order: list.length,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    list.push(profile);
    await this.save(list);
    return profile;
  },

  async update(id, patch) {
    let list = await this.load();
    let profile = list.find(p => p.id === id);
    if (!profile) {
      throw new Error("Profile not found.");
    }
    if (patch.name !== undefined) {
      let cleanName = String(patch.name).trim().slice(0, 48);
      if (!cleanName) {
        throw new Error("Profil adı boş olamaz / Profile name cannot be empty.");
      }
      profile.name = cleanName;
    }
    if (patch.icon !== undefined) {
      profile.icon = sanitizeIcon(
        patch.icon,
        profile.name.charAt(0).toUpperCase() || "P"
      );
    }
    if (patch.accentColor !== undefined) {
      profile.accentColor = sanitizeColor(patch.accentColor);
    }
    await this.save(list);
    return profile;
  },

  async setArchived(id, archived) {
    let list = await this.load();
    let profile = list.find(p => p.id === id);
    if (!profile) {
      throw new Error("Profile not found.");
    }
    if (archived && this.isCurrent(profile)) {
      throw new Error("Aktif profil arşivlenemez.");
    }
    profile.archived = Boolean(archived);
    await this.save(list);
    return profile;
  },

  async deleteProfile(id, { deleteData = false } = {}) {
    let list = await this.load();
    let profile = list.find(p => p.id === id);
    if (!profile) {
      throw new Error("Profile not found.");
    }
    if (this.isCurrent(profile)) {
      throw new Error("Aktif profil silinemez. Önce başka bir profile geçin.");
    }
    if (!deleteData) {
      profile.archived = true;
      await this.save(list);
      return { archived: true, deletedData: false };
    }

    let targetNorm = normalizePath(profile.profileDir);
    let currentNorm = normalizePath(this.getCurrentProfileDir());
    let rootNorm = normalizePath(this.getProfilesDir());
    if (!targetNorm || targetNorm === currentNorm || !targetNorm.startsWith(rootNorm)) {
      throw new Error(
        "Güvenlik nedeniyle AYASCELL/Profiles dışındaki klasör silinmedi."
      );
    }

    await IOUtils.remove(profile.profileDir, {
      recursive: true,
      ignoreAbsent: true,
    });
    await this.save(list.filter(p => p.id !== id));
    return { archived: false, deletedData: true };
  },

  launch(profile) {
    if (!profile?.profileDir || this.isCurrent(profile)) {
      return;
    }
    let exe = Services.dirsvc.get("XREExeF", Ci.nsIFile);
    let process = Cc["@mozilla.org/process/util;1"].createInstance(
      Ci.nsIProcess
    );
    process.init(exe);
    let args = ["--profile", profile.profileDir, "--no-remote", "-purgecaches"];
    process.run(false, args, args.length);
  },
};
