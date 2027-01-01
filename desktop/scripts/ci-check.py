#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""AYASCELL Browser offline repository validator (stdlib only, Python 3.10+).

Prints [PASS], [SKIP], or [FAIL] for each check with a concise summary and
exits 0 only when there are zero failures.
"""

from __future__ import annotations

import hashlib
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AYASCELL_COMPONENTS = ROOT / "desktop" / "changes" / "browser" / "components" / "ayascell"
AYASCELL_BRANDING = ROOT / "desktop" / "changes" / "browser" / "branding" / "ayascell"
EXTENSIONS_DIR = ROOT / "desktop" / "changes" / "browser" / "app" / "distribution" / "extensions"

VERSION_RE = re.compile(r"^\d+\.\d+\.\d+\.\d+$")
COMMIT_RE = re.compile(r"^[0-9a-f]{40}$")
MOZ_BUILD_BLOCK_RE = re.compile(
    r"((?:EXTRA_JS_MODULES|FINAL_TARGET_FILES)[A-Za-z0-9_.]*)\s*\+=\s*\[(.*?)\]",
    re.S,
)
UBLOCK_XPI = "uBlock0@raymondhill.net.xpi"
UBLOCK_SHA256 = "8e2ab7a53250b3543318fe5bf98c5017333296b5d24d6070add67142818d10fe"
LANGPACK_XPI = "langpack-tr@firefox.mozilla.org.xpi"


def _rel(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return str(path)


def check_version() -> tuple[str, str]:
    path = ROOT / "desktop" / "VERSION"
    if not path.is_file():
        return "FAIL", "desktop/VERSION is missing"
    value = path.read_text(encoding="utf-8").strip()
    if not VERSION_RE.match(value):
        return "FAIL", f"'{value}' does not match MAJOR.MINOR.PATCH.BUILD"
    parts = [int(part) for part in value.split(".")]
    if any(part < 0 or part > 65535 for part in parts):
        return "FAIL", f"'{value}' has a segment outside 0-65535"
    return "PASS", f"{value} (4-part version, segments 0-65535)"


def check_upstream_lock() -> tuple[str, str]:
    path = ROOT / "desktop" / "upstream.lock"
    if not path.is_file():
        return "FAIL", "desktop/upstream.lock is missing"
    text = path.read_text(encoding="utf-8")

    def field(name: str) -> str | None:
        match = re.search(rf'^{name}\s*=\s*"([^"]*)"', text, re.M)
        return match.group(1) if match else None

    repository = field("repository")
    firefox_version = field("firefox_version")
    commit = field("commit")
    problems: list[str] = []
    if not repository or not repository.startswith("https://"):
        problems.append("repository must be an https:// URL")
    if not firefox_version or not firefox_version.strip():
        problems.append("firefox_version is empty")
    if not commit or not COMMIT_RE.match(commit):
        problems.append("commit must be 40 lowercase hex characters")
    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", f"{firefox_version} @ {commit[:12]} ({repository})"


def check_ay_status() -> tuple[str, str]:
    script = ROOT / "desktop" / "bin" / "ay.py"
    if not script.is_file():
        return "FAIL", "desktop/bin/ay.py is missing"
    proc = subprocess.run(
        [sys.executable, str(script), "status"],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        lines = (proc.stderr or proc.stdout).strip().splitlines()
        tail = lines[-1] if lines else "no output"
        return "FAIL", f"exit {proc.returncode}: {tail}"
    return "PASS", "python desktop/bin/ay.py status exited 0"


def check_patch() -> tuple[str, str]:
    path = ROOT / "desktop" / "changes" / "patches" / "ayascell-desktop-shell.patch"
    if not path.is_file():
        return "FAIL", "desktop/changes/patches/ayascell-desktop-shell.patch is missing"
    content = path.read_text(encoding="utf-8", errors="replace")
    if not content.strip():
        return "FAIL", "patch file is empty"
    if "diff --git " not in content:
        return "FAIL", "patch has no 'diff --git ' header"
    return "PASS", f"{path.stat().st_size} bytes, {content.count('diff --git ')} file diff(s)"


def _js_targets() -> list[Path]:
    targets: list[Path] = []
    if AYASCELL_COMPONENTS.is_dir():
        targets += sorted(
            p
            for p in AYASCELL_COMPONENTS.rglob("*")
            if p.is_file() and (p.suffix in {".js", ".mjs"} or p.name.endswith(".sys.mjs"))
        )
    website_app = ROOT / "website" / "app.js"
    if website_app.is_file():
        targets.append(website_app)
    return targets


def check_js_syntax() -> tuple[str, str]:
    node = shutil.which("node")
    if node is None:
        return "SKIP", "node not found on PATH"
    targets = _js_targets()
    if not targets:
        return "SKIP", "no JavaScript files found"
    failures: list[str] = []
    for path in targets:
        proc = subprocess.run(
            [node, "--check", str(path)],
            text=True,
            capture_output=True,
            check=False,
        )
        if proc.returncode != 0:
            lines = (proc.stderr or proc.stdout).strip().splitlines()
            reason = lines[-1] if lines else f"exit {proc.returncode}"
            failures.append(f"{_rel(path)} ({reason})")
    if failures:
        return "FAIL", f"{len(failures)}/{len(targets)} failed: " + "; ".join(failures)
    return "PASS", f"{len(targets)} file(s) pass node --check"


def _css_targets() -> list[Path]:
    targets: list[Path] = []
    if AYASCELL_COMPONENTS.is_dir():
        targets += sorted(p for p in AYASCELL_COMPONENTS.rglob("*.css") if p.is_file())
    website_css = ROOT / "website" / "style.css"
    if website_css.is_file():
        targets.append(website_css)
    return targets


def check_css_braces() -> tuple[str, str]:
    targets = _css_targets()
    if not targets:
        return "SKIP", "no CSS files found"
    failures: list[str] = []
    for path in targets:
        text = re.sub(
            r"/\*.*?\*/",
            "",
            path.read_text(encoding="utf-8", errors="replace"),
            flags=re.S,
        )
        opens, closes = text.count("{"), text.count("}")
        if opens != closes:
            failures.append(f"{_rel(path)} (open={opens}, close={closes})")
    if failures:
        return "FAIL", "; ".join(failures)
    return "PASS", f"{len(targets)} file(s) have balanced braces"


def check_moz_build_sorted() -> tuple[str, str]:
    files = [
        AYASCELL_COMPONENTS / "moz.build",
        AYASCELL_BRANDING / "moz.build",
    ]
    problems: list[str] = []
    blocks = 0
    for path in files:
        if not path.is_file():
            problems.append(f"missing {_rel(path)}")
            continue
        text = path.read_text(encoding="utf-8")
        file_blocks = 0
        for match in MOZ_BUILD_BLOCK_RE.finditer(text):
            file_blocks += 1
            blocks += 1
            items = re.findall(r'"([^"]+)"', match.group(2))
            if items != sorted(items):
                problems.append(f"{_rel(path)} {match.group(1)} is not alphabetically sorted")
        if file_blocks == 0:
            problems.append(f"{_rel(path)} has no EXTRA_JS_MODULES/FINAL_TARGET_FILES block")
    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", f"{blocks} block(s) alphabetically sorted"


def check_sidebar_xml() -> tuple[str, str]:
    path = AYASCELL_COMPONENTS / "window" / "sidebar.inc.xhtml"
    if not path.is_file():
        return "FAIL", "desktop/changes/browser/components/ayascell/window/sidebar.inc.xhtml is missing"
    wrapped = (
        '<root xmlns:html="http://www.w3.org/1999/xhtml">'
        + path.read_text(encoding="utf-8")
        + "</root>"
    )
    try:
        ET.fromstring(wrapped)
    except ET.ParseError as exc:
        return "FAIL", f"XML parse error: {exc}"
    return "PASS", "sidebar.inc.xhtml is well-formed XML"


def _zip_ok(path: Path) -> bool:
    try:
        with zipfile.ZipFile(path) as archive:
            return archive.testzip() is None
    except (zipfile.BadZipFile, OSError):
        return False


def check_bundled_extensions() -> tuple[str, str]:
    ublock = EXTENSIONS_DIR / UBLOCK_XPI
    langpack = EXTENSIONS_DIR / LANGPACK_XPI
    problems: list[str] = []
    if not ublock.is_file():
        problems.append(f"missing {_rel(ublock)}")
    else:
        digest = hashlib.sha256(ublock.read_bytes()).hexdigest()
        if digest != UBLOCK_SHA256:
            problems.append(f"{UBLOCK_XPI} SHA-256 mismatch (got {digest})")
        if not _zip_ok(ublock):
            problems.append(f"{UBLOCK_XPI} is not a valid ZIP archive")
    if not langpack.is_file():
        problems.append(f"missing {_rel(langpack)}")
    elif not _zip_ok(langpack):
        problems.append(f"{LANGPACK_XPI} is not a valid ZIP archive")
    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", f"{UBLOCK_XPI} SHA-256 + zip ok; {LANGPACK_XPI} zip ok"


def check_native_release_assets() -> tuple[str, str]:
    problems: list[str] = []
    ver_file = ROOT / "desktop" / "VERSION"
    disp_file = ROOT / "desktop" / "changes" / "browser" / "config" / "version_display.txt"
    if not ver_file.is_file() or not disp_file.is_file():
        problems.append("missing desktop/VERSION or version_display.txt")
    else:
        ver = ver_file.read_text(encoding="utf-8").strip()
        disp = disp_file.read_text(encoding="utf-8").strip()
        if ver != disp:
            problems.append(f"version_display.txt '{disp}' != desktop/VERSION '{ver}'")

    patch = ROOT / "desktop" / "changes" / "patches" / "ayascell-native-release.patch"
    if not patch.is_file() or patch.stat().st_size == 0 or "diff --git " not in patch.read_text(encoding="utf-8", errors="replace"):
        problems.append("missing or invalid ayascell-native-release.patch")

    der_dir = ROOT / "desktop" / "changes" / "toolkit" / "mozapps" / "update" / "updater"
    for name in ("release_primary.der", "release_secondary.der"):
        p = der_dir / name
        if not p.is_file() or p.stat().st_size == 0:
            problems.append(f"missing or empty {name}")

    for name in (
        "branding.nsi",
        "ayascellbrowser.VisualElementsManifest.xml",
        "firefox64.ico",
        "wizHeader.bmp",
        "wizHeaderRTL.bmp",
        "wizWatermark.bmp",
        "stubinstaller/bgstub.jpg",
        "stubinstaller/installing_page.css",
        "stubinstaller/profile_cleanup_page.css",
    ):
        p = AYASCELL_BRANDING / name
        if not p.is_file() or p.stat().st_size == 0:
            problems.append(f"missing or empty branding/{name}")

    nsis_ico = (
        ROOT / "desktop" / "changes" / "toolkit" / "mozapps" / "installer" / "windows" / "nsis" / "setup.ico"
    )
    if not nsis_ico.is_file() or nsis_ico.stat().st_size == 0:
        problems.append("missing or empty toolkit/mozapps/installer/windows/nsis/setup.ico overlay")
    elif nsis_ico.read_bytes()[:4] != b"\x00\x00\x01\x00":
        problems.append("setup.ico overlay is not a valid ICO file")

    sfx_overlay = (
        ROOT / "desktop" / "changes" / "other-licenses" / "7zstub" / "firefox" / "7zSD.Win32.sfx"
    )
    if not sfx_overlay.is_file() or sfx_overlay.stat().st_size == 0:
        problems.append("missing or empty other-licenses/7zstub/firefox/7zSD.Win32.sfx overlay")
    else:
        sfx_bytes = sfx_overlay.read_bytes()
        if not sfx_bytes.startswith(b"MZ"):
            problems.append("7zSD.Win32.sfx overlay is not a PE executable")
        elif "AYASCELL Browser".encode("utf-16-le") not in sfx_bytes:
            problems.append("7zSD.Win32.sfx overlay has no AYASCELL version branding")
        elif ver_file.is_file():
            expected_version = ver_file.read_text(encoding="utf-8").strip()
            if expected_version.encode("utf-16-le") not in sfx_bytes:
                problems.append(
                    f"7zSD.Win32.sfx overlay version metadata does not match desktop/VERSION '{expected_version}'"
                )

    locale_overlay = (
        ROOT / "desktop" / "changes" / "browser" / "locales" / "en-US" / "installer" / "custom.properties"
    )
    locale_text = (
        locale_overlay.read_text(encoding="utf-8", errors="replace")
        if locale_overlay.is_file()
        else ""
    )
    if (
        not locale_overlay.is_file()
        or "REG_APP_DESC=" not in locale_text
        or "UN_SURVEY_CHECKBOX_LABEL" in locale_text
    ):
        problems.append("missing AYASCELL installer custom.properties overlay")

    telemetry_patch = (
        ROOT / "desktop" / "changes" / "patches" / "ayascell-installer-zero-telemetry.patch"
    )
    if (
        not telemetry_patch.is_file()
        or "SendTelemetryPing" not in telemetry_patch.read_text(encoding="utf-8", errors="replace")
    ):
        problems.append("missing ayascell-installer-zero-telemetry.patch")

    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", "version_display, native patch, DER certs, NSIS/stub branding, installer setup.ico/SFX/locale ok"


CHECKS: list[tuple[str, Callable[[], tuple[str, str]]]] = [
    ("1. desktop/VERSION", check_version),
    ("2. desktop/upstream.lock", check_upstream_lock),
    ("3. ay.py status", check_ay_status),
    ("4. desktop shell patch", check_patch),
    ("5. JavaScript syntax", check_js_syntax),
    ("6. CSS brace balance", check_css_braces),
    ("7. moz.build ordering", check_moz_build_sorted),
    ("8. sidebar XHTML", check_sidebar_xml),
    ("9. bundled extensions", check_bundled_extensions),
    ("10. native release assets", check_native_release_assets),
]


def main() -> int:
    passed = skipped = failed = 0
    for name, check in CHECKS:
        try:
            status, detail = check()
        except Exception as exc:  # noqa: BLE001 - unexpected errors must fail the run
            status, detail = "FAIL", f"unexpected error: {exc}"
        print(f"[{status}] {name}: {detail}")
        if status == "PASS":
            passed += 1
        elif status == "SKIP":
            skipped += 1
        else:
            failed += 1
    print(f"\nSummary: {passed} passed, {skipped} skipped, {failed} failed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
