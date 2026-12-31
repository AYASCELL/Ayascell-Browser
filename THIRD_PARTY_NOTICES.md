# THIRD_PARTY_NOTICES.md — AYASCELL Browser

**Developer / Publisher:** AYASCELL  
**Repository:** https://github.com/AYASCELL/Ayascell-Browser  
**Project License:** Mozilla Public License 2.0 (`MPL-2.0`) — see [LICENSE](LICENSE)

This file lists the third-party components used by AYASCELL Browser, where they live, and how they are redistributed.

## Bundled in Repository & Builds

| Component | Version / ID | Upstream Source | License | Redistribution Notes |
|---|---|---|---|---|
| Mozilla Firefox ESR `tr` Language Pack | `langpack-tr@firefox.mozilla.org` `153.9.20261202.12535` | https://ftp.mozilla.org/pub/firefox/releases/153.9.0esr/win64/xpi/tr.xpi | `MPL-2.0` | Shipped unmodified as a signed XPI under `desktop/changes/browser/app/distribution/extensions/`. Runtime brand override in `Langpack.startup()` preserves AYASCELL Browser branding. |
| uBlock Origin | `1.78.2` (`uBlock0@raymondhill.net.xpi`) | https://github.com/gorhill/uBlock | `GPL-3.0-or-later` | Shipped unmodified as an official Mozilla-signed XPI separate extension under `desktop/changes/browser/app/distribution/extensions/`. SHA-256: `8E2AB7A53250B3543318FE5BF98C5017333296B5D24D6070ADD67142818D10FE`. |

## External Engine Checkout (gitignored)

| Component | Version / Commit | Upstream Source | License | Notes |
|---|---|---|---|---|
| Mozilla Firefox ESR | `153.9.0esr` (`ddb95fa1bb32e33d7ed8c6b615d83b0fb18eadd1`) | https://github.com/mozilla-firefox/firefox | `MPL-2.0` (+ component notices in `about:license`) | Checked out into gitignored `desktop/engine/` by `desktop/bin/ay.py setup --approved` and pinned in `desktop/upstream.lock`. Modified MPL-2.0 files are published as patches in this repository. |

## Planned (Android)

Not yet included in the repository or any build. Exact pinned versions and license texts will be recorded here when Android development begins:

- Mozilla GeckoView (`MPL-2.0`)
- AndroidX / Jetpack Compose / Kotlin (`Apache-2.0`)

## Trademark & Branding Notice

Mozilla and Firefox trademarks are excluded from the `MPL-2.0` license grant and are not used as AYASCELL Browser branding.

AYASCELL logos, icons, and wordmarks under `desktop/changes/browser/branding/ayascell/` are **proprietary to AYASCELL** and are excluded from the `MPL-2.0` grant.
