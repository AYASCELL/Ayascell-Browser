#!/usr/bin/env bash
# Packs a packaged browser directory into a signed Mozilla complete MAR update.
#
#   MAR_KEY="$(cat primary.key.pem)" desktop/scripts/make-full-update.sh <app_dir> <output.mar>

set -euo pipefail

app="${1:?usage: desktop/scripts/make-full-update.sh <app_dir> <output.mar>}"
out="${2:?usage: desktop/scripts/make-full-update.sh <app_dir> <output.mar>}"
desktop_dir="$(cd "$(dirname "$0")/.." && pwd)"

if [ -z "${MAR_KEY:-}" ]; then
  echo "::error::MAR_KEY (AYASCELL_MAR_SIGNING_KEY) is required to sign updates." >&2
  exit 1
fi

ini="$app/application.ini"
[ -f "$ini" ] || { echo "::error::Missing $ini" >&2; exit 1; }

cert_der="$desktop_dir/changes/toolkit/mozapps/update/updater/release_primary.der"
[ -f "$cert_der" ] || { echo "::error::Missing $cert_der" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
(umask 077; printf '%s\n' "$MAR_KEY" > "$work/key.pem")

python3 -m venv "$work/venv"
"$work/venv/bin/pip" install --quiet mar==3.2.1

packaging="$desktop_dir/engine/tools/update-packaging"
if [ ! -f "$packaging/make_full_update.sh" ]; then
  packaging="$work/update-packaging"
  commit="$(sed -n 's/^commit *= *"\(.*\)"/\1/p' "$desktop_dir/upstream.lock")"
  for script in make_full_update.sh common.sh; do
    curl -fsSL --create-dirs -o "$packaging/$script" \
      "https://raw.githubusercontent.com/mozilla-firefox/firefox/$commit/tools/update-packaging/$script"
  done
  chmod +x "$packaging"/*.sh
fi

cat > "$work/mar" <<EOF
#!/usr/bin/env bash
args=()
while [ \$# -gt 0 ]; do
  if [ "\$1" = -C ]; then cd "\$2"; shift; else args+=("\$1"); fi
  shift
done
exec "$work/venv/bin/mar" -k "$work/key.pem" "\${args[@]}"
EOF
chmod +x "$work/mar"

version="$(sed -n 's/^Version=//p' "$ini")"
mkdir -p "$(dirname "$out")"
MAR="$work/mar" MOZ_PRODUCT_VERSION="$version" MAR_CHANNEL_ID=ayascell-release \
  "$packaging/make_full_update.sh" "$out" "$app"

openssl x509 -inform der -pubkey -noout -in "$cert_der" > "$work/public.pem"
"$work/venv/bin/mar" -k "$work/public.pem" -v "$out"
ls -lh "$out"
