#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""AYASCELL Browser desktop overlay CLI (stdlib only).

Moves frontend changes between desktop/changes/ and gitignored desktop/engine/.
Enforces the indirilenler.txt approval guardrail before fetching upstream source.
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

DESKTOP = Path(__file__).resolve().parent.parent
CHANGES = DESKTOP / "changes"
ENGINE = DESKTOP / "engine"
LOCK = DESKTOP / "upstream.lock"
BASE_TAG = "ayascell-upstream-base"
APPLIED_TAG = "ayascell-applied"
SKIP_COPY = {"README.md"}


def run_git(*args: str, cwd: Path = ENGINE, check: bool = True) -> subprocess.CompletedProcess[str]:
    proc = subprocess.run(
        ["git", *args],
        cwd=cwd,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
        check=False,
    )
    if check and proc.returncode != 0:
        sys.exit(f"ay: git {' '.join(args)} failed:\n{proc.stderr.strip()}")
    return proc


def read_lock() -> tuple[str, str, str]:
    text = LOCK.read_text(encoding="utf-8")
    def field(name: str) -> str:
        match = re.search(rf'^{name}\s*=\s*"([^"]+)"', text, re.M)
        if not match:
            sys.exit(f"ay: missing '{name}' in {LOCK}")
        return match.group(1)
    return field("repository"), field("firefox_version"), field("commit")


def list_changes() -> tuple[list[Path], list[Path]]:
    if not CHANGES.exists():
        return [], []
    patches: list[Path] = []
    copies: list[Path] = []
    for path in sorted(CHANGES.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(CHANGES)
        if rel.as_posix() in SKIP_COPY:
            continue
        (patches if path.suffix == ".patch" else copies).append(rel)
    return patches, copies


def patch_files(patch_path: Path) -> list[str]:
    content = patch_path.read_text(encoding="utf-8")
    return re.findall(r"^diff --git a/(\S+) b/\S+", content, flags=re.M)


def check_patch_ownership(patches: list[Path]) -> dict[str, Path]:
    owners: dict[str, Path] = {}
    for rel in patches:
        for target in patch_files(CHANGES / rel):
            if target in owners:
                sys.exit(f"ay: '{target}' belongs to both {owners[target]} and {rel}")
            owners[target] = rel
    return owners


def cmd_status(_args: argparse.Namespace) -> None:
    repo, version, commit = read_lock()
    patches, copies = list_changes()
    check_patch_ownership(patches)
    engine_ready = (ENGINE / ".git").exists()
    print(f"AYASCELL Desktop Overlay Status")
    print(f"  Upstream : {repo}")
    print(f"  Version  : {version}")
    print(f"  Commit   : {commit}")
    print(f"  Patches  : {len(patches)}")
    print(f"  Overlays : {len(copies)}")
    print(f"  Engine   : {'present' if engine_ready else 'not fetched yet'} ({ENGINE})")


def cmd_setup(args: argparse.Namespace) -> None:
    if not args.approved:
        sys.exit(
            "ay: refused to download Firefox source without --approved.\n"
            "Record a PENDING entry in indirilenler.txt and obtain explicit user approval first."
        )
    repo, version, commit = read_lock()
    if not (ENGINE / ".git").exists():
        ENGINE.mkdir(parents=True, exist_ok=True)
        run_git("init", "--quiet")
        run_git("remote", "add", "origin", repo)
    run_git("config", "core.longpaths", "true")
    if run_git("cat-file", "-e", f"{commit}^{{commit}}", check=False).returncode != 0:
        print(f"ay: fetching Firefox {version} ({commit})...")
        run_git("fetch", "--quiet", "--depth", "1", "origin", commit)
    run_git("checkout", "--quiet", "--force", "-B", "ayascell", commit)
    run_git("tag", "--force", BASE_TAG)
    run_git("tag", "--force", APPLIED_TAG)
    mozconfig = ENGINE / "mozconfig"
    if not mozconfig.exists():
        target = (DESKTOP / "mozconfigs" / "artifact-local").as_posix()
        mozconfig.write_text(f'. "{target}"\n', encoding="utf-8")
    print(f"ay: engine ready at {version} ({commit})")


def cmd_apply(args: argparse.Namespace) -> None:
    if not (ENGINE / ".git").exists():
        sys.exit("ay: desktop/engine is not initialized. Run 'status' or approved 'setup' first.")
    dirty = run_git("diff", "--name-only", APPLIED_TAG).stdout.strip()
    if dirty and not args.force:
        sys.exit("ay: engine has uncommitted edits; run 'refresh' first or pass --force.")
    patches, copies = list_changes()
    check_patch_ownership(patches)
    run_git("checkout", "--quiet", "--force", BASE_TAG)
    run_git("clean", "-fd", "--quiet")
    for rel in patches:
        proc = run_git("apply", "--check", str(CHANGES / rel), check=False)
        if proc.returncode != 0:
            sys.exit(f"ay: patch check failed for {rel}:\n{proc.stderr.strip()}")
        run_git("apply", str(CHANGES / rel))
    for rel in copies:
        dst = ENGINE / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(CHANGES / rel, dst)
    run_git("add", "-A")
    run_git(
        "-c", "user.name=ayascell-bot", "-c", "user.email=dev@ayascell.local",
        "commit", "--quiet", "--no-verify", "--allow-empty", "-m", "AYASCELL overlay",
    )
    run_git("tag", "--force", APPLIED_TAG)
    print(f"ay: applied {len(patches)} patch(es) and {len(copies)} overlay file(s).")


def cmd_refresh(_args: argparse.Namespace) -> None:
    if not (ENGINE / ".git").exists():
        sys.exit("ay: desktop/engine is not initialized.")
    patches, copies = list_changes()
    owners = check_patch_ownership(patches)
    copy_set = {c.as_posix() for c in copies}
    changed = [line for line in run_git("diff", "--name-only", APPLIED_TAG).stdout.splitlines() if line]
    if not changed:
        print("ay: no edits in engine since last apply.")
        return
    unowned = [f for f in changed if f not in owners and f not in copy_set]
    if unowned:
        sys.exit(f"ay: assign these new upstream files to a patch or overlay first: {', '.join(unowned)}")
    for f in changed:
        if f in copy_set:
            shutil.copy2(ENGINE / f, CHANGES / f)
            print(f"ay: refreshed overlay {f}")
    touched_patches = {owners[f] for f in changed if f in owners}
    for rel in sorted(touched_patches):
        files = patch_files(CHANGES / rel)
        diff = run_git("diff", BASE_TAG, "--", *files).stdout
        (CHANGES / rel).write_text(diff, encoding="utf-8", newline="\n")
        print(f"ay: refreshed patch {rel}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="ay", description="AYASCELL desktop overlay CLI")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("status", help="Show lock, change counts, and engine status (offline)")
    p_setup = sub.add_parser("setup", help="Fetch pinned Firefox ESR into desktop/engine (requires approval)")
    p_setup.add_argument("--approved", action="store_true", help="Confirm indirilenler.txt approval exists")
    p_apply = sub.add_parser("apply", help="Apply desktop/changes onto desktop/engine")
    p_apply.add_argument("--force", action="store_true", help="Discard uncommitted edits in engine")
    sub.add_parser("refresh", help="Write edits from desktop/engine back to desktop/changes")
    args = parser.parse_args()
    {"status": cmd_status, "setup": cmd_setup, "apply": cmd_apply, "refresh": cmd_refresh}[args.command](args)


if __name__ == "__main__":
    main()
