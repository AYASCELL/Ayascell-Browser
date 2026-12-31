# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities **privately** — never disclose 0-days or unpatched issues in public GitHub issues.

- **GitHub Private Security Advisories:** https://github.com/AYASCELL/Ayascell-Browser/security/advisories
- **Email:** ayascellsoftware@gmail.com

Include the affected version/build, reproduction steps, and any proof-of-concept details. We will acknowledge the report and coordinate disclosure through the advisory.

## Supported Versions

| Version | Supported |
|---|---|
| Latest `0.1.x.x` desktop preview | Yes |
| Pinned Firefox ESR `153.9.0esr` engine security line | Yes — tracked daily by `.github/workflows/engine-watch.yml` |
| Older preview builds | No — update to the latest release |

Engine security advisories are tracked against the pinned Firefox ESR `153.9.0esr` line in `desktop/upstream.lock`. `Engine Watch` checks Mozilla's published ESR version daily and opens an upgrade issue when a newer ESR ships.

## Threat Model Summary

- **All remote web content is untrusted.** AYASCELL Browser layers its UI over Gecko's existing security architecture (site isolation, strict Enhanced Tracking Protection, HTTPS-Only).
- **Quick Apps run sandboxed.** Quick Apps load in their own remote `<browser>` elements under a null principal and never receive privileged chrome APIs.
- **Zero telemetry by default.** No analytics, and no unsolicited crash uploads — telemetry and crash auto-submit are disabled in the default preferences.
- **Never commit secrets.** Secrets, tokens, keystores, signing certificates, and user profiles must never be committed to the repository (`*.jks`, `*.keystore`, `*.pfx`, `*.p12`, and `.env*` are gitignored).
- **Default-deny downloads.** Nothing is downloaded or installed without an explicit approved entry in `indirilenler.txt`.

## Scope

In scope: the AYASCELL desktop overlay (`desktop/changes/`), bundled extension/configuration handling, and release packaging. Vulnerabilities in the upstream Mozilla Firefox ESR engine should also be reported to Mozilla (https://bugzilla.mozilla.org) — we still want to know so we can bump the engine pin.
