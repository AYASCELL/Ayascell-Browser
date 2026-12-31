#!/usr/bin/env bash
set -euo pipefail

OBJ_DIR="${AYASCELL_LINUX_OBJ:-$HOME/ayascell-linux-obj}"
BIN="$OBJ_DIR/dist/bin/firefox"
PROFILE_DIR="${AYASCELL_LINUX_PROFILE:-$HOME/.cache/ayascell-linux-smoke}"

if [ ! -x "$BIN" ]; then
  echo "Build output not found: $BIN" >&2
  exit 1
fi

export MOZ_LEGACY_PROFILES=1
export MOZ_ENABLE_WAYLAND=1

ARGS=()
for arg in "$@"; do
  if [ "$arg" = "--x11" ]; then
    export MOZ_ENABLE_WAYLAND=0
    export GDK_BACKEND=x11
  else
    ARGS+=("$arg")
  fi
done

mkdir -p "$PROFILE_DIR"
# Artifact Build keeps the upstream BuildID constant, so pass -purgecaches on
# dev launches to ensure updated JS/XUL modules always load.
exec "$BIN" --profile "$PROFILE_DIR" --no-remote -purgecaches "${ARGS[@]}"
