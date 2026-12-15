---
name: echos-art-animation
description: Create, audit, fix, pack and integrate ECHOS game art, icons, scenery, visual effects and animation in Phaser, including sprite alignment and Animation Lab checks. Use for all visual asset or animation work in this repository. Exclude unrelated rules and data changes.
---

# ECHOS art and animation

Read [the direction](../../../docs/ART_DIRECTION.md), [asset history](../../../ART.md), [audit](../../../docs/ASSET_AUDIT.md) and the existing clip registry before touching images or playback. Inspect the original forge, Bran frames 1–4 and the named character's individual portrait. Keep the warm gold light, red heraldry, sharp pixel contours, compact silhouettes and side view. Preserve approved art that passes review.

## Generate and reject

Use the built-in generator with the individual portrait and the relevant approved motion or room reference attached. Record the exact English prompt, source, transformation and review result. Work in small batches. One sheet per subject and action. Check the first result before continuing. Start with [base](../../../docs/references/082/base.txt), append [walk](../../../docs/references/082/walk.txt) for a gait or this action template.

> Animate only the attached character performing {action}, facing right. Show {anticipation}, {contact}, {follow-through}, {settle} in reading order. Lock the feet, hip pivot, face, costume and tool lengths. Separate poses clearly. Use a square transparent PNG, exact 2x2 grid, one whole figure per cell, generous padding, no scenery, labels, shadows or grid.

Reject fake alpha, clipped tools, light fringes, changed faces, repeated or mirrored opposite steps, hand-to-chin walking poses, floating loads and style drift. Hands and tools must make physical contact. Prefer a new targeted sheet to a distorted pose. Do not silently substitute paid services or placeholder drawings.

## Prepare and integrate

- Inspect the actual alpha range and connected silhouettes. Remove stray edge pixels and cut equal cells. Inspect individual crops, including transparent edges on light and dark. Keep small props. Register by eyes, pelvis, belt, sole and grip. Do not fit each action to the top of its hat or tool.
- Pack lossless WebP at 192 px per cell with bottom-centre (96,184) for motion or (96,172) for Bran. Preserve bent knees and intentional lowering. Use the existing per-character world scale from the direction document. Keep stable grip sockets. Change only the facing sign on reversal.
- Keep pure action selection separate from Phaser. Use one simulation clock and per-actor elapsed time or distance, advance strides by travel, hold on pause, align effects with contact. Reuse pooled objects. Change textures and frames only as needed. Check idle, work, return and delivery transitions in both directions. Keep Y depth and camera independent of party membership.
- Record new frames in the shared animation registry and manifest. Run the packer and regenerate contact sheets and animated previews. Open ?lab=1, compare the action against idle on a real background, enable pivot and frame guides, step every frame and loop at target FPS. Verify in play at 1x, 2x and 4x with overlapping assignments, empty routes and purchases.

## Before publishing

Run npm test, npm run typecheck, npm run build, git diff --check and the browser suites in README. Review decoded recordings and screenshots on phone and desktop layouts. Confirm no errors, asset failures, clipping or growing scene pools. Rework failures and repeat the affected tests. Update the audit, source manifest and release notes. Only publish if authorized for the current task and tested. Check the exact Actions SHA and the deployed build. Distinguish frame sampling, automated measurements and real-device tests in the report.
