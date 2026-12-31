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
out_file="$(cd "$out_dir" && pwd)/AYASCELL-Browser-${version}-x86_64.AppImage"
upinfo="gh-releases-zsync|AYASCELL|Ayascell-Browser|latest|AYASCELL-Browser-*-x86_64.AppImage.zsync"

if [ -n "$runtime_file" ]; then
  ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 \
    "$appimagetool_bin" -u "$upinfo" --runtime-file "$runtime_file" "$appdir" "$out_file"
else
  ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 \
    "$appimagetool_bin" -u "$upinfo" "$appdir" "$out_file"
fi

ls -lh "$out_dir"/AYASCELL-Browser-"${version}"-x86_64.AppImage*
