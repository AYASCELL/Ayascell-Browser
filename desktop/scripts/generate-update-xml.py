#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""Generate ayascell-update-manifest.json and static Mozilla AUS update.xml files.

Usage:
  generate-update-xml.py manifest --build-info BUILD_INFO --tag TAG \
    --linux-mar LINUX_MAR --windows-mar WIN_MAR --out MANIFEST_JSON
  generate-update-xml.py xml --manifest MANIFEST_JSON --out-dir SITE_DIR
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from xml.sax.saxutils import quoteattr

REPO_SLUG = "AYASCELL/Ayascell-Browser"
RELEASES_BASE = f"https://github.com/{REPO_SLUG}/releases"
CHANNEL = "ayascell-release"


def sha512_hex(path: Path) -> str:
    h = hashlib.sha512()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_build_info(path: Path) -> dict[str, str]:
    info: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or "=" not in line:
            continue
        k, v = line.split("=", 1)
        info[k.strip()] = v.strip()
    for required in ("version", "display_version", "buildid"):
        if not info.get(required):
            sys.exit(f"Missing '{required}' in {path}")
    return info


def cmd_manifest(args: argparse.Namespace) -> None:
    info = parse_build_info(Path(args.build_info))
    tag = args.tag
    display_version = args.display_version or info["display_version"]
    linux_mar = Path(args.linux_mar)
    win_mar = Path(args.windows_mar)
    for p in (linux_mar, win_mar):
        if not p.is_file():
            sys.exit(f"Missing MAR file: {p}")

    manifest = {
        "version": display_version,
        "displayVersion": display_version,
        "appVersion": info["version"],
        "buildID": info["buildid"],
        "channel": CHANNEL,
        "tag": tag,
        "detailsURL": f"{RELEASES_BASE}/tag/{tag}",
        "updates": [
            {
                "platform": "linux-x86_64",
                "buildTargets": ["Linux_x86_64-gcc3"],
                "url": f"{RELEASES_BASE}/download/{tag}/{linux_mar.name}",
                "hashFunction": "sha512",
                "hashValue": sha512_hex(linux_mar),
                "size": linux_mar.stat().st_size,
            },
            {
                "platform": "windows-x86_64",
                "buildTargets": ["WINNT_x86_64-msvc-x64", "WINNT_x86_64-msvc"],
                "url": f"{RELEASES_BASE}/download/{tag}/{win_mar.name}",
                "hashFunction": "sha512",
                "hashValue": sha512_hex(win_mar),
                "size": win_mar.stat().st_size,
            },
        ],
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote update manifest: {out_path}")


def cmd_xml(args: argparse.Namespace) -> None:
    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / ".nojekyll").write_text("", encoding="utf-8")

    channel = manifest.get("channel", CHANNEL)
    display_version = manifest["displayVersion"]
    app_version = manifest["appVersion"]
    build_id = manifest["buildID"]
    details_url = manifest["detailsURL"]

    written = 0
    for entry in manifest["updates"]:
        targets = entry.get("buildTargets", [])
        url = entry["url"]
        hash_fn = entry["hashFunction"]
        hash_val = entry["hashValue"]
        size = str(entry["size"])

        xml_body = (
            '<?xml version="1.0"?>\n'
            "<updates>\n"
            f'  <update type="minor"'
            f' displayVersion={quoteattr(display_version)}'
            f' appVersion={quoteattr(app_version)}'
            f' platformVersion={quoteattr(app_version)}'
            f' buildID={quoteattr(build_id)}'
            f' detailsURL={quoteattr(details_url)}>\n'
            f'    <patch type="complete"'
            f' URL={quoteattr(url)}'
            f' hashFunction={quoteattr(hash_fn)}'
            f' hashValue={quoteattr(hash_val)}'
            f' size={quoteattr(size)}/>\n'
            "  </update>\n"
            "</updates>\n"
        )

        for target in targets:
            dest = out_dir / "updates" / channel / target / "update.xml"
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(xml_body, encoding="utf-8")
            print(f"Wrote {dest}")
            written += 1

    if written == 0:
        sys.exit("No buildTargets found in update manifest.")


def main() -> None:
    parser = argparse.ArgumentParser(description="AYASCELL Browser AUS update XML generator")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_man = sub.add_parser("manifest", help="Build ayascell-update-manifest.json")
    p_man.add_argument("--build-info", required=True)
    p_man.add_argument("--tag", required=True)
    p_man.add_argument("--display-version", default="")
    p_man.add_argument("--linux-mar", required=True)
    p_man.add_argument("--windows-mar", required=True)
    p_man.add_argument("--out", required=True)

    p_xml = sub.add_parser("xml", help="Render static update.xml tree from manifest")
    p_xml.add_argument("--manifest", required=True)
    p_xml.add_argument("--out-dir", required=True)

    args = parser.parse_args()
    if args.cmd == "manifest":
        cmd_manifest(args)
    else:
        cmd_xml(args)


if __name__ == "__main__":
    main()
