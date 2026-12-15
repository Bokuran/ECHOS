# ECHOS — Idle Blacksmith RPG

## 0.8.2 · ECHOS Cozy Medieval Fantasy

[Game](https://bokuran.github.io/ECHOS/) · [Animation Lab](https://bokuran.github.io/ECHOS/?lab=1) · [Direction](docs/ART_DIRECTION.md) · [Inventory and review](docs/ASSET_AUDIT.md) · [Project skill](.agents/skills/echos-art-animation/SKILL.md)

Install with Node 22.12+ and npm install. Use npm run dev -- --port 5189 and visit /?lab=1 for the isolated Phaser lab. Choose the actor, clip, optional comparison and environment. Use the frame buttons, FPS, left-facing and guide controls. No simulation runs in this mode.

Test with npm test, npm run typecheck, npm run build and git diff --check. Browser QA requires Playwright and installed Chrome. With the local server running, run node tests/lab.cjs, node tests/visual.cjs and node tests/browser.cjs. Pass the built index URL as an argument to each script to verify production output. Capture instructions follow below. To reproduce the atlases install sharp, Pillow and numpy and run node tools/motion.cjs at the repository root. Run python tools/previews.py to write the individual animations and contact sheets to screenshots/previews. The shipping build consumes prepacked textures and requires none of the art or browser QA packages.

## 0.8.1 · Visual checks

Run `npm test`, `npm run typecheck`, `npm run build`. For optional browser checks install Playwright, Chrome and Python imageio-ffmpeg. Start Vite on port 5189 and run `node tests/browser.cjs` and `node tests/visual.cjs`. Both accept a URL. Run `node tests/capture.cjs 1 2 4` to capture four scenes at each speed. TEST_URL and CAPTURE_DIR override the defaults. The fixture cycles visitor appearance IDs and replenishes missing recipe samples for the visitor test and supplies resources and gold, sleeps the browser RAF loop and drives Phaser Game.step at 24 Hz, encoding rendered canvas frames and saving timestamps and actor positions. This checks animation at reproducible intervals, not device frame rates.

## 0.8.0 • Living World

Choose Вылазки to dispatch a team, then Рабочие to follow a route. On small screens open Отряд и найм to hire or equip individual workers. Select an item in Инвентарь to compare its bonus with the chosen worker’s gear. Лавка contains sales, settings and reset. See [art notes](ART.md) and [changes](CHANGELOG.md).

Browser-first prototype of an idle blacksmith shop. Phaser 4.2.1 + TypeScript + Vite. Planned Android target via Capacitor (not configured).

## GitHub Pages

Upload all files and folders from this project, including `.github/workflows/pages.yml`, into the repository root on `main`. GitHub repository Settings → Pages → Source: GitHub Actions. A push to main runs the rule tests, TypeScript check, Vite build, then deploys `dist`. For Bokuran/ECHOS the intended URL is https://bokuran.github.io/ECHOS/ after successful deployment. If the workflow file is missing, create it manually at the same path.

## Local development

Node 22.12+.

```sh
npm install
npm test
npm run dev
npm run build
```

Open the local address reported by Vite. Do not double-click index.html: this version uses npm dependencies and modules.

## Gameplay

The blacksmith automatically smelts metal, forges a sword, armor or ring, and carries the item to the display. Customers browse and buy a matching item if they have enough gold. Use recipe buttons, speed, pause, or spend gold on forge improvements. The prototype stops production when the display is full or the next recipe is unaffordable. Gold and progress reset when the page is reloaded.

## Files

- `src/rules.ts`: engine-independent simulation
- `src/main.ts`: Phaser scene and HTML controls
- `src/style.css`: responsive interface
- `tests/rules.test.ts`: rules tests
- `.github/workflows/pages.yml`: build and deployment

Placeholder art; no final sprites, combat, saving, Android build, or monetization. Engine install was blocked by npm DNS in the authoring environment, so real Phaser rendering and full build must be verified by CI. Do not treat this as a tested release.
