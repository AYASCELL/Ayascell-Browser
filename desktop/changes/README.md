# Desktop Changes Overlay (`desktop/changes/`)

- Every new AYASCELL file belongs under `desktop/changes/` mirroring its target path in `desktop/engine/` (primary home: `browser/components/ayascell/`, branding: `browser/branding/ayascell/`).
- `.patch` files edit existing Firefox files; each upstream file belongs to **at most one** `.patch` (enforced by `python desktop/bin/ay.py status`).
- Keep **Stages 1–5** strictly JS/CSS/XHTML/FTL so Firefox Artifact Build (`./mach build faster`) works locally.
- Never copy assets, logos, or branding from Hilal, Floorp, Mozilla, Chrome, or Brave.
