#!/usr/bin/env bash
# Builds and packages AYASCELL Browser natively on a Linux CI runner.
#
#   desktop/scripts/ci-build-native.sh linux|windows
#
# Outputs are collected under desktop/dist/.

set -euo pipefail

target="${1:?usage: desktop/scripts/ci-build-native.sh linux|windows}"
desktop_dir="$(cd "$(dirname "$0")/.." && pwd)"
repo_dir="$(cd "$desktop_dir/.." && pwd)"
engine="$desktop_dir/engine"

case "$target" in
  linux|windows) ;;
  *) echo "Unknown target: $target" >&2; exit 2 ;;
esac

cat > "$engine/mozconfig" <<EOF
AYASCELL_DESKTOP="$desktop_dir"
. "\$AYASCELL_DESKTOP/mozconfigs/release-$target"
EOF

echo "=== mozconfig ($target) ==="
cat "$desktop_dir/mozconfigs/release-$target"

cd "$engine"
export MOZBUILD_STATE_PATH="${MOZBUILD_STATE_PATH:-$HOME/.mozbuild}"

for attempt in 1 2 3; do
  if timeout --kill-after=1m 20m ./mach --no-interactive configure; then
    break
  fi
  if [ "$attempt" = 3 ]; then
    echo "::error::configure failed three times for $target" >&2
    exit 1
  fi
  echo "::warning::configure did not finish (attempt $attempt), retrying..."
done

./mach --no-interactive build
./mach --no-interactive package

objdir="$(./mach environment --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["topobjdir"])')"
dist_out="$desktop_dir/dist"
rm -rf "$dist_out"
mkdir -p "$dist_out"

case "$target" in
  linux)
    find "$objdir/dist" -maxdepth 1 -type f -name '*.linux-*.tar.xz' \
      ! -name '*.tests.*' ! -name '*.crashreporter-symbols*' \
      -exec cp {} "$dist_out/" \;
    ls "$dist_out"/*.linux-*.tar.xz >/dev/null
    ;;
  windows)
    find "$objdir/dist" -maxdepth 1 -type f -name '*.win64.zip' \
      -exec cp {} "$dist_out/" \;
    installer="$(find "$objdir/dist" -maxdepth 3 -type f -name '*.installer.exe' | head -n1 || true)"
    if [ -z "$installer" ]; then
      echo "::error::No Windows NSIS installer (.installer.exe) was produced." >&2
      exit 1
    fi
    cp "$installer" "$dist_out/"
    ;;
esac

app_dir=""
for candidate in "$objdir/dist/ayascellbrowser" "$objdir/dist/firefox"; do
  if [ -f "$candidate/application.ini" ]; then
    app_dir="$candidate"
    break
  fi
done
if [ -z "$app_dir" ]; then
  echo "::error::Could not locate packaged application.ini under $objdir/dist" >&2
  exit 1
fi

if [ "$target" = "windows" ]; then
  python3 - "$app_dir" "$dist_out" <<'EOF'
import glob
import os
import sys
import zipfile

app_dir, dist_out = sys.argv[1:3]
required = ("vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll", "msvcp140_atomic_wait.dll")

missing = [name for name in required if not os.path.isfile(os.path.join(app_dir, name))]
if missing:
    raise SystemExit(f"Missing MSVC runtime DLLs in {app_dir}: {', '.join(missing)}")

zips = sorted(glob.glob(os.path.join(dist_out, "*.win64.zip")))
if not zips:
    raise SystemExit(f"No .win64.zip found in {dist_out}")
with zipfile.ZipFile(zips[0]) as archive:
    names = {os.path.basename(name).lower() for name in archive.namelist()}
missing = [name for name in required if name.lower() not in names]
if missing:
    raise SystemExit(f"Missing MSVC runtime DLLs in {os.path.basename(zips[0])}: {', '.join(missing)}")

print("MSVC runtime DLLs verified in app dir and zip:", ", ".join(required))
EOF
fi

display_ver="$(tr -d '[:space:]' < "$desktop_dir/VERSION")"
source_sha="$(git -C "$repo_dir" rev-parse --verify HEAD)"
python3 - "$app_dir/application.ini" "$display_ver" "$source_sha" "$app_dir" <<'EOF' > "$dist_out/BUILD_INFO"
import configparser, sys
ini_path, display_ver, source_sha, app_dir = sys.argv[1:5]
cfg = configparser.ConfigParser()
if not cfg.read(ini_path):
    raise SystemExit(f"Missing {ini_path}")
app = cfg["App"]
print(f"version={app.get('Version')}")
print(f"display_version={display_ver}")
print(f"buildid={app.get('BuildID')}")
print(f"source={source_sha}")
print(f"app_dir={app_dir}")
EOF

echo "=== $dist_out ==="
ls -lh "$dist_out"
cat "$dist_out/BUILD_INFO"
