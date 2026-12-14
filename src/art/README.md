# ECHOS v0.7 Forge art

The approved user-supplied AI-generated cozy medieval forge set is normalized into two WebP textures. Upload both to this directory (not the repository root):
- forge-room.webp: 1280x720 RGB background
- forge-atlas.webp: 960x1152 RGBA, 5 columns x 6 rows, 192x192 cells

Frame order: idle 0, walk 1–4, smelt 5–8 (already facing left), hammer 9–12, carry 13–16, fire 17–20, sword/armor/ring/ingot 21–24, four customers 25–28, anvil foreground 29. Character foot origin (96,172). Item origin (96,96).

Source: the nine images generated/approved by the project owner in the ECHOS conversation. Resliced and resized for this build; no third-party pack. The full source-hash manifest and raster QA report are included in the prepared local art package. The user must verify commercial release obligations. The new renderer is optional until both WebP files exist, so the existing 0.6 scene remains playable. Browser visual QA remains pending.
