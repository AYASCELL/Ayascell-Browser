# Desktop Packaging (`desktop/packaging/`)

Planned Stage 7 packaging targets (no binaries or scripts generated yet):

- **Windows (`windows/`):** NSIS installer, uninstaller, portable zip, SignPath/Authenticode check, RSA-signed MAR updates. See [docs/architecture/WINDOWS.md](../../docs/architecture/WINDOWS.md).
- **Linux (`linux/`):** `*.tar.xz`, **AppImage** (must export `MOZ_LEGACY_PROFILES=1` and `MOZ_APP_LAUNCHER`), and **Flatpak** (`DisableAppUpdate: true` in `policies.json`). See [docs/architecture/LINUX.md](../../docs/architecture/LINUX.md).
