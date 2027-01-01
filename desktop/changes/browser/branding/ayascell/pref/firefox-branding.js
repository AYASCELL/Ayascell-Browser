/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// AYASCELL Browser default branding preferences.

pref("startup.homepage_override_url", "");
pref("startup.homepage_welcome_url", "");
pref("startup.homepage_welcome_url.additional", "");

// AYASCELL Browser automatic updates (users can disable or choose prompt mode in Settings).
pref("app.update.auto", true);
pref("app.update.interval", 86400);
pref("app.update.promptWaitTime", 86400);
pref("app.update.url.manual", "https://github.com/AYASCELL/Ayascell-Browser/releases/latest");
pref("app.update.url.details", "https://github.com/AYASCELL/Ayascell-Browser/releases");
pref("app.releaseNotesURL.aboutDialog", "https://github.com/AYASCELL/Ayascell-Browser/releases");
pref("app.update.checkInstallTime.days", 2);
pref("app.update.badgeWaitTime", 0);

// Default desktop tab layout: horizontal tabs + native Split View + Sidebar revamp.
pref("browser.profiles.enabled", true);
pref("privacy.userContext.enabled", true);
pref("privacy.userContext.ui.enabled", false);
// Hide Mozilla Account / Sync & More from Mozilla promo until AYASCELL Sync / Ecosystem ships.
pref("identity.fxaccounts.enabled", false);
pref("browser.preferences.moreFromMozilla", false);
// Keep Private Browsing free of Mozilla VPN / Focus promos.
pref("browser.promo.focus.enabled", false);
pref("browser.privatebrowsing.vpnpromourl", "");
// Prevent StartupOSIntegration from creating Start Menu .lnk shortcuts pointing to precompiled private_browsing.exe,0.
pref("browser.privacySegmentation.createdShortcut", true);
pref("sidebar.revamp", true);
pref("sidebar.verticalTabs", false);
pref("browser.tabs.splitView.enabled", true);
pref("browser.tabs.groups.enabled", true);
pref("browser.tabs.groups.hoverPreview.enabled", true);
pref("browser.tabs.closeWindowWithLastTab", false);
pref("browser.startup.page", 3);

// AYASCELL Browser custom offline-first New Tab, Turkish UI default & Sidebar defaults.
pref("browser.startup.homepage.abouthome_cache.enabled", false);
pref("browser.newtabpage.activity-stream.selfLoading.enabled", true);
pref("browser.newtabpage.activity-stream.remote-renderer.enabled", false);
pref("ayascell.newtab.enabled", true);
pref("ayascell.newtab.bg", "tint");
pref("ayascell.newtab.bg.image", "");
pref("ayascell.newtab.showClock", true);
pref("ayascell.newtab.clockStyle", "minimal");
pref("ayascell.newtab.clockFormat", "24");
pref("ayascell.newtab.showGreeting", true);
pref("ayascell.newtab.showQuickBar", true);
pref("ayascell.welcome.completed", false);
pref("browser.aboutwelcome.enabled", false);
pref("ayascell.sidebar.collapsed", false);
pref("ayascell.sidebar.width", 232);
pref("ayascell.ui.locale", "tr");
pref("intl.locale.requested", "tr,en-US");
pref("ayascell.ui.theme", "dark");
pref("ayascell.ui.accentColor", "#FF6B1A");
pref("ayascell.ui.accentFollowWorkspace", true);
pref("layout.css.prefers-color-scheme.content-override", 0);
pref("privacy.fingerprintingProtection.overrides", "-CSSPrefersColorScheme");
pref("ayascell.quickapp.docked", false);
pref("browser.toolbars.bookmarks.visibility", "never");

// Stage 6 privacy defaults: HTTPS-Only, GPC/DNT, no prefetch or telemetry.
// NOTE: browser.contentblocking.category="strict" is applied as a user pref in
// AyascellWindow._initPrivacyDefaults() so ContentBlockingPrefs activates all
// strict sub-prefs instead of reverting an equal-to-default value to "standard".
pref("dom.security.https_only_mode", true);
pref("privacy.globalprivacycontrol.enabled", true);
pref("privacy.donottrackheader.enabled", true);
pref("network.prefetch-next", false);
pref("network.dns.disablePrefetch", true);
pref("network.http.speculative-parallel-limit", 0);
pref("datareporting.healthreport.uploadEnabled", false);
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("browser.ping-centre.telemetry", false);
pref("toolkit.telemetry.enabled", false);
pref("toolkit.telemetry.unified", false);
pref("toolkit.telemetry.archive.enabled", false);
pref("app.shield.optoutstudies.enabled", false);
pref("browser.crashReports.unsubmittedCheck.autoSubmit2", false);
pref("browser.crashReports.unsubmittedCheck.enabled", false);
pref("browser.discovery.enabled", false);
pref("browser.ipProtection.enabled", false);
pref("datareporting.usage.uploadEnabled", false);
pref("app.normandy.enabled", false);
pref("app.normandy.api_url", "");
pref("nimbus.rollouts.enabled", false);
pref("toolkit.telemetry.server", "data:,");
pref("browser.region.network.url", "");
pref("captivedetect.canonicalURL", "");
pref("network.captive-portal-service.enabled", false);
pref("network.connectivity-service.enabled", false);
pref("browser.safebrowsing.downloads.remote.enabled", false);
pref("browser.search.update", false);
// Search suggestions stay enabled like a normal browser; only Mozilla-side engine updates are off above.
pref("browser.search.suggest.enabled", true);
pref("browser.urlbar.suggest.searches", true);
// Disable built-in AI features; on-device translations remain available.
pref("browser.ai.control.default", "blocked");
pref("browser.ai.control.translations", "available");
pref("browser.ml.enable", false);
pref("browser.ml.chat.enabled", false);
pref("browser.ml.chat.menu", false);
pref("browser.ml.chat.page", false);
pref("browser.ml.chat.shortcuts", false);
pref("browser.ml.linkPreview.enabled", false);
pref("browser.tabs.groups.smart.enabled", false);
pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
pref("browser.newtabpage.activity-stream.showSponsored", false);
pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);

// Standard developer console self-XSS guard.
pref("devtools.selfxss.count", 5);

// Stage 6/7 Memory & Resource Optimization defaults (preserves Fission site isolation).
pref("dom.ipc.processCount.webIsolated", 2);
pref("dom.ipc.processPrelaunch.fission.number", 1);
pref("browser.tabs.unloadOnLowMemory", true);
pref("browser.newtab.preload", false);
pref("browser.sessionhistory.max_total_viewers", 2);
pref("ayascell.memorySaver.enabled", true);
pref("ayascell.memorySaver.timeoutMin", 15);
pref("ayascell.quickapp.idleUnloadMin", 20);
