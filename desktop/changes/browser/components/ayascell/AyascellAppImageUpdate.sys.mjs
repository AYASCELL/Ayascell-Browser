/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// AYASCELL Browser: self-update support for the Linux AppImage build.
//
// Mozilla's built-in MAR updater can't run inside an AppImage because the
// squashfs mount is read-only. Instead, AppImage builds replace the running
// .AppImage file itself (like zsync/AppImageUpdate would) after downloading
// the new release asset from GitHub and verifying its SHA-256 checksum.

const { AppConstants } = ChromeUtils.importESModule(
  "resource://gre/modules/AppConstants.sys.mjs"
);
const { setTimeout: timerSetTimeout, clearTimeout: timerClearTimeout } =
  ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");

const REPO_SLUG = "AYASCELL/Ayascell-Browser";
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO_SLUG}/releases/latest`;
const RELEASES_URL = `https://github.com/${REPO_SLUG}/releases`;

const PREF_AUTO_CHECK = "ayascell.appimageUpdate.autoCheck";
const PREF_AUTO_DOWNLOAD = "ayascell.appimageUpdate.autoDownload";
const PREF_LAST_CHECK = "ayascell.appimageUpdate.lastCheck";

const STARTUP_CHECK_DELAY_MS = 15_000;
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const RETRY_INTERVAL_MS = 60 * 60 * 1000;

const STATUS = {
  IDLE: "idle",
  CHECKING: "checking",
  UP_TO_DATE: "up-to-date",
  AVAILABLE: "available",
  DOWNLOADING: "downloading",
  READY: "ready",
  ERROR: "error",
};

let state = {
  status: STATUS.IDLE,
  currentVersion: "",
  latestVersion: "",
  tagName: "",
  assetName: "",
  assetURL: "",
  assetSize: 0,
  checksumsURL: "",
  releaseURL: RELEASES_URL,
  progress: 0,
  total: 0,
  errorCode: "",
};

const listeners = new Set();

function getCurrentVersion() {
  return AppConstants.MOZ_APP_VERSION_DISPLAY || Services.appinfo.version || "";
}

function getAppImagePath() {
  try {
    return Services.env.get("APPIMAGE") || "";
  } catch {
    return "";
  }
}

function isAppImage() {
  return AppConstants.platform === "linux" && Boolean(getAppImagePath());
}

function getPrefBool(name, fallback) {
  try {
    return Services.prefs.getBoolPref(name, fallback);
  } catch {
    return fallback;
  }
}

function isAutoCheckEnabled() {
  return getPrefBool(PREF_AUTO_CHECK, true);
}

function isAutoDownloadEnabled() {
  return getPrefBool(PREF_AUTO_DOWNLOAD, true);
}

function getLastCheckMs() {
  try {
    return Number(Services.prefs.getStringPref(PREF_LAST_CHECK, "0")) || 0;
  } catch {
    return 0;
  }
}

function markCheckedNow() {
  try {
    Services.prefs.setStringPref(PREF_LAST_CHECK, String(Date.now()));
  } catch {}
  if (started) {
    scheduleCheck(CHECK_INTERVAL_MS);
  }
}

function currentState() {
  return {
    ...state,
    currentVersion: getCurrentVersion(),
  };
}

function notify() {
  const snapshot = currentState();
  for (const listener of [...listeners]) {
    try {
      listener(snapshot);
    } catch (ex) {
      console.error("AYASCELL AppImage update listener failed:", ex);
    }
  }
}

function setState(patch) {
  state = { ...state, ...patch };
  notify();
}

function parseVersion(version) {
  let core = String(version || "")
    .trim()
    .replace(/^v/i, "")
    .split("-")[0];
  let parts = core.split(".").map(part => parseInt(part, 10) || 0);
  while (parts.length < 4) {
    parts.push(0);
  }
  return parts;
}

function isNewerVersion(latest, current) {
  let a = parseVersion(latest);
  let b = parseVersion(current);
  let length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    let diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) {
      return diff > 0;
    }
  }
  return false;
}

function parseChecksums(text) {
  let sums = {};
  for (let raw of String(text || "").split(/\r?\n/)) {
    let line = raw.trim();
    let match = line.match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (match) {
      sums[match[2].trim()] = match[1].toLowerCase();
    }
  }
  return sums;
}

function updateError(code, cause) {
  let error = new Error(code);
  error.ayascellUpdateCode = code;
  error.cause = cause;
  return error;
}

async function fetchReleaseViaApi() {
  let response = await fetch(LATEST_RELEASE_API, {
    headers: {
      Accept: "application/vnd.github+json",
    },
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GitHub API returned HTTP ${response.status}`);
  }
  let release = await response.json();
  let tag = String(release.tag_name || "");
  let latest = tag.replace(/^v/i, "");
  let assets = Array.isArray(release.assets) ? release.assets : [];
  let asset = assets.find(
    item =>
      typeof item.name === "string" &&
      /-x86_64\.AppImage$/i.test(item.name)
  );
  let checksums = assets.find(item => item.name === "SHA256SUMS.txt");
  return {
    tag,
    latest,
    releaseURL:
      typeof release.html_url === "string" && release.html_url
        ? release.html_url
        : `${RELEASES_URL}/tag/${tag}`,
    assetName: asset?.name || "",
    assetURL: asset?.browser_download_url || "",
    assetSize: Number(asset?.size) || 0,
    checksumsURL: checksums?.browser_download_url || "",
  };
}

async function fetchReleaseViaLatestRedirect() {
  let response = await fetch(
    `https://github.com/${REPO_SLUG}/releases/latest`,
    {
      credentials: "omit",
      cache: "no-store",
    }
  );
  let finalURL = response.url || "";
  let match = finalURL.match(/\/releases\/tag\/([^/?#]+)/);
  try {
    response.body?.cancel?.();
  } catch {}
  if (!match) {
    throw new Error(
      `Could not resolve the latest release tag (HTTP ${response.status})`
    );
  }
  let tag = decodeURIComponent(match[1]);
  let latest = tag.replace(/^v/i, "");
  let assetName = `AYASCELL-Browser-${latest}-x86_64.AppImage`;
  let downloadBase = `https://github.com/${REPO_SLUG}/releases/download/${tag}`;
  return {
    tag,
    latest,
    releaseURL: `https://github.com/${REPO_SLUG}/releases/tag/${tag}`,
    assetName,
    assetURL: `${downloadBase}/${assetName}`,
    assetSize: 0,
    checksumsURL: `${downloadBase}/SHA256SUMS.txt`,
  };
}

async function resolveRelease() {
  try {
    return await fetchReleaseViaApi();
  } catch (apiError) {
    console.warn(
      "AYASCELL AppImage update: GitHub API lookup failed, trying releases/latest:",
      apiError
    );
    return fetchReleaseViaLatestRedirect();
  }
}

async function checkForUpdates() {
  if (
    state.status === STATUS.CHECKING ||
    state.status === STATUS.DOWNLOADING ||
    state.status === STATUS.READY
  ) {
    return currentState();
  }

  setState({
    status: STATUS.CHECKING,
    errorCode: "",
    progress: 0,
    total: 0,
  });

  try {
    let release = await resolveRelease();
    let { tag, latest, releaseURL } = release;
    if (!latest) {
      throw new Error("Release is missing a version tag");
    }

    if (!isNewerVersion(latest, getCurrentVersion())) {
      markCheckedNow();
      setState({
        status: STATUS.UP_TO_DATE,
        latestVersion: latest,
        tagName: tag,
        releaseURL,
        errorCode: "",
      });
      return currentState();
    }

    if (
      !release.assetURL ||
      !/-x86_64\.AppImage$/i.test(release.assetName)
    ) {
      throw new Error("Release is missing the x86_64 AppImage asset");
    }
    if (!release.checksumsURL) {
      throw new Error("Release is missing SHA256SUMS.txt");
    }

    markCheckedNow();
    setState({
      status: STATUS.AVAILABLE,
      latestVersion: latest,
      tagName: tag,
      assetName: release.assetName,
      assetURL: release.assetURL,
      assetSize: release.assetSize,
      checksumsURL: release.checksumsURL,
      releaseURL,
      progress: 0,
      total: release.assetSize,
      errorCode: "",
    });
  } catch (ex) {
    console.error("AYASCELL AppImage update check failed:", ex);
    setState({
      status: STATUS.ERROR,
      errorCode: ex?.ayascellUpdateCode || "network",
    });
  }
  return currentState();
}

async function downloadAndInstall() {
  if (
    (state.status !== STATUS.AVAILABLE && state.status !== STATUS.ERROR) ||
    !state.assetURL
  ) {
    return currentState();
  }
  let appImagePath = getAppImagePath();
  if (!appImagePath) {
    setState({ status: STATUS.ERROR, errorCode: "no-appimage" });
    return currentState();
  }

  let tmpPath = `${appImagePath}.ayascell-update-${Services.appinfo.processID}`;
  setState({ status: STATUS.DOWNLOADING, progress: 0, errorCode: "" });

  try {
    await IOUtils.remove(tmpPath, { ignoreAbsent: true });
    let response = await fetch(state.assetURL, {
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok) {
      throw updateError(
        "download",
        new Error(`Release download returned HTTP ${response.status}`)
      );
    }

    let total =
      Number(response.headers.get("Content-Length")) || state.assetSize || 0;
    let loaded = 0;
    let lastNotified = 0;
    let lastPercent = -1;
    setState({ total });

    let reader =
      response.body && typeof response.body.getReader === "function"
        ? response.body.getReader()
        : null;
    if (reader) {
      let first = true;
      while (true) {
        let { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (!value || !value.length) {
          continue;
        }
        await IOUtils.write(tmpPath, value, {
          mode: first ? "overwrite" : "append",
        });
        first = false;
        loaded += value.length;
        let now = Date.now();
        let percent = total ? Math.floor((loaded / total) * 100) : 0;
        if (percent !== lastPercent || now - lastNotified > 500) {
          lastPercent = percent;
          lastNotified = now;
          setState({ progress: loaded, total: total || loaded });
        }
      }
    } else {
      let buffer = new Uint8Array(await response.arrayBuffer());
      await IOUtils.write(tmpPath, buffer, { mode: "overwrite" });
      loaded = buffer.length;
    }

    if (!loaded) {
      throw updateError("download", new Error("Update download was empty"));
    }
    setState({ progress: loaded, total: total || loaded });

    let checksumsResponse = await fetch(state.checksumsURL, {
      credentials: "omit",
      cache: "no-store",
    });
    if (!checksumsResponse.ok) {
      throw updateError(
        "verify",
        new Error(`Checksum download returned HTTP ${checksumsResponse.status}`)
      );
    }
    let sums = parseChecksums(await checksumsResponse.text());
    let expected = sums[state.assetName];
    if (!expected) {
      throw updateError(
        "verify",
        new Error(`No checksum listed for ${state.assetName}`)
      );
    }
    let actual = await IOUtils.computeHexDigest(tmpPath, "sha256");
    if (actual.toLowerCase() !== expected) {
      throw updateError(
        "verify",
        new Error(`SHA-256 mismatch for ${state.assetName}`)
      );
    }

    await IOUtils.setPermissions(tmpPath, 0o755, false);

    try {
      await IOUtils.move(tmpPath, appImagePath);
    } catch (ex) {
      throw updateError("write", ex);
    }

    setState({
      status: STATUS.READY,
      progress: loaded,
      total: total || loaded,
      errorCode: "",
    });
  } catch (ex) {
    console.error("AYASCELL AppImage update failed:", ex);
    try {
      await IOUtils.remove(tmpPath, { ignoreAbsent: true });
    } catch {}
    setState({
      status: STATUS.ERROR,
      errorCode: ex?.ayascellUpdateCode || "download",
    });
  }
  return currentState();
}

async function restartAndApply() {
  if (state.status !== STATUS.READY) {
    return false;
  }
  let appImagePath = getAppImagePath();
  if (!appImagePath) {
    setState({ status: STATUS.ERROR, errorCode: "no-appimage" });
    return false;
  }

  try {
    let scriptPath = PathUtils.join(
      PathUtils.profileDir,
      "ayascell-appimage-restart.sh"
    );
    let script = [
      "#!/bin/sh",
      "count=0",
      'while kill -0 "$1" 2>/dev/null && [ "$count" -lt 600 ]; do',
      "  sleep 0.2",
      "  count=$((count + 1))",
      "done",
      'exec "$2"',
      "",
    ].join("\n");
    await IOUtils.writeUTF8(scriptPath, script, { mode: "overwrite" });
    await IOUtils.setPermissions(scriptPath, 0o755, false);

    let shellFile = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    shellFile.initWithPath("/bin/sh");
    let process = Cc["@mozilla.org/process/util;1"].createInstance(
      Ci.nsIProcess
    );
    process.init(shellFile);
    let args = [
      scriptPath,
      String(Services.appinfo.processID),
      appImagePath,
    ];
    process.run(false, args, args.length);

    let quitting = false;
    try {
      quitting = Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
    } catch (ex) {
      console.error("AYASCELL AppImage restart failed:", ex);
    }
    if (!quitting) {
      try {
        if (typeof process.kill === "function") {
          process.kill();
        }
      } catch {}
      return false;
    }
    return true;
  } catch (ex) {
    console.error("AYASCELL AppImage restart helper failed:", ex);
    setState({ status: STATUS.ERROR, errorCode: "write" });
    return false;
  }
}

let started = false;
let scheduleTimer = null;

function cancelScheduledCheck() {
  if (scheduleTimer !== null) {
    try {
      timerClearTimeout(scheduleTimer);
    } catch {}
    scheduleTimer = null;
  }
}

function scheduleCheck(delayMs) {
  cancelScheduledCheck();
  if (!isAppImage() || !isAutoCheckEnabled()) {
    return;
  }
  scheduleTimer = timerSetTimeout(() => {
    scheduleTimer = null;
    performScheduledCheck().catch(ex => {
      console.error("AYASCELL AppImage update: scheduled check failed:", ex);
      scheduleCheck(RETRY_INTERVAL_MS);
    });
  }, Math.max(1000, delayMs));
}

function nextCheckDelay() {
  let last = getLastCheckMs();
  let now = Date.now();
  if (!last || last > now) {
    return STARTUP_CHECK_DELAY_MS;
  }
  let elapsed = now - last;
  if (elapsed >= CHECK_INTERVAL_MS) {
    return STARTUP_CHECK_DELAY_MS;
  }
  return CHECK_INTERVAL_MS - elapsed;
}

async function performScheduledCheck() {
  if (!isAppImage() || !isAutoCheckEnabled()) {
    return;
  }
  if (Services.io?.offline) {
    scheduleCheck(RETRY_INTERVAL_MS);
    return;
  }
  let result = await checkForUpdates();
  if (result.status === STATUS.AVAILABLE && isAutoDownloadEnabled()) {
    downloadAndInstall().catch(ex => {
      console.error("AYASCELL AppImage update: automatic download failed:", ex);
    });
  }
  if (result.status === STATUS.ERROR) {
    scheduleCheck(RETRY_INTERVAL_MS);
  } else {
    scheduleCheck(CHECK_INTERVAL_MS);
  }
}

const prefObserver = {
  observe(_subject, topic, data) {
    if (topic !== "nsPref:changed") {
      return;
    }
    if (data === PREF_AUTO_CHECK) {
      if (isAutoCheckEnabled()) {
        scheduleCheck(nextCheckDelay());
      } else {
        cancelScheduledCheck();
      }
    } else if (data === PREF_AUTO_DOWNLOAD) {
      if (isAutoDownloadEnabled() && state.status === STATUS.AVAILABLE) {
        downloadAndInstall();
      }
    }
  },
};

function init() {
  if (started || !isAppImage()) {
    return;
  }
  if (typeof Cu !== "undefined" && Cu.isInAutomation) {
    return;
  }
  started = true;
  try {
    Services.prefs.addObserver(PREF_AUTO_CHECK, prefObserver);
    Services.prefs.addObserver(PREF_AUTO_DOWNLOAD, prefObserver);
  } catch (ex) {
    console.warn("AYASCELL AppImage update: pref observer failed:", ex);
  }
  scheduleCheck(nextCheckDelay());
}

export const AyascellAppImageUpdate = {
  STATUS,
  PREF_AUTO_CHECK,
  PREF_AUTO_DOWNLOAD,
  isAppImage,
  init,
  isAutoCheckEnabled,
  isAutoDownloadEnabled,
  getState: currentState,
  checkForUpdates,
  downloadAndInstall,
  restartAndApply,
  addListener(listener) {
    listeners.add(listener);
  },
  removeListener(listener) {
    listeners.delete(listener);
  },
};
