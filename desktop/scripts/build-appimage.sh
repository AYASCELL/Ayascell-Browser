#!/usr/bin/env bash
# Builds an x86_64 AppImage (+ .zsync) from the Linux release tarball.
#
#   desktop/scripts/build-appimage.sh <linux-tarball.tar.xz> <version> <output_dir>

set -euo pipefail

tarball="${1:?usage: desktop/scripts/build-appimage.sh <linux-tarball.tar.xz> <version> <output_dir>}"
version="${2:?usage: desktop/scripts/build-appimage.sh <linux-tarball.tar.xz> <version> <output_dir>}"
out_dir="${3:?usage: desktop/scripts/build-appimage.sh <linux-tarball.tar.xz> <version> <output_dir>}"

desktop_dir="$(cd "$(dirname "$0")/.." && pwd)"
id="ayascell-browser"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

appdir="$work/AppDir"
mkdir -p "$appdir/usr/lib/$id" "$appdir/usr/share/icons/hicolor/256x256/apps" "$out_dir"

tar -xf "$tarball" -C "$appdir/usr/lib/$id" --strip-components=1

# The squashfs mount is read-only, so Mozilla's built-in MAR updater can't apply
# updates inside an AppImage. Disable it for this build only via enterprise
# policy; AYASCELL's in-app updater (AyascellAppImageUpdate.sys.mjs) replaces the
# .AppImage file itself. Windows/Linux tarball builds keep the MAR updater.
policy_file="$appdir/usr/lib/$id/distribution/policies.json"
mkdir -p "$(dirname "$policy_file")"
python3 - "$policy_file" <<'PY'
import json
import sys

path = sys.argv[1]
try:
    with open(path, encoding="utf-8") as handle:
        data = json.load(handle)
except FileNotFoundError:
    data = {"policies": {}}

policies = data.get("policies")
if not isinstance(policies, dict):
    policies = {}
    data["policies"] = policies
policies["DisableAppUpdate"] = True

with open(path, "w", encoding="utf-8") as handle:
    json.dump(data, handle, indent=2)
    handle.write("\n")
PY
grep -q '"DisableAppUpdate": true' "$policy_file"

cp "$desktop_dir/changes/browser/branding/ayascell/default256.png" \
  "$appdir/usr/share/icons/hicolor/256x256/apps/$id.png"
cp "$desktop_dir/changes/browser/branding/ayascell/default256.png" "$appdir/$id.png"
ln -s "$id.png" "$appdir/.DirIcon"

sed 's/^Exec=ayascell-browser/Exec=AppRun/' \
  "$desktop_dir/packaging/linux/ayascell-browser.desktop" > "$appdir/$id.desktop"

cp "$desktop_dir/packaging/linux/AppRun" "$appdir/AppRun"
chmod +x "$appdir/AppRun"

appimagetool_bin="${APPIMAGETOOL:-appimagetool}"
runtime_file="${URUNTIME_FILE:-}"
out_name="AYASCELL-Browser-${version}-x86_64.AppImage"
out_file="$(cd "$out_dir" && pwd)/$out_name"
upinfo="gh-releases-zsync|AYASCELL|Ayascell-Browser|latest|AYASCELL-Browser-*-x86_64.AppImage.zsync"

# zsyncmake writes the .zsync into its cwd; build from the output directory.
(
  cd "$out_dir"
  if [ -n "$runtime_file" ]; then
    ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 \
      "$appimagetool_bin" -u "$upinfo" --runtime-file "$runtime_file" "$appdir" "$out_name"
  else
    ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 \
      "$appimagetool_bin" -u "$upinfo" "$appdir" "$out_name"
  fi
)

if [ ! -s "$out_file.zsync" ]; then
  echo "::error::zsyncmake did not create $out_file.zsync" >&2
  exit 1
fi

ls -lh "$out_dir"/AYASCELL-Browser-"${version}"-x86_64.AppImage*
