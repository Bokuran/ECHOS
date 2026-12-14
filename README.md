# ECHOS — Idle Blacksmith RPG

## 0.8.1 · Visual checks

Run `npm test`, `npm run typecheck`, `npm run build`. For optional browser checks install Playwright, Chrome and Python imageio-ffmpeg. Start Vite on port 5189 and run `node tests/browser.cjs` and `node tests/visual.cjs`. Both accept a URL. Run `node tests/capture.cjs 1 2 4` to capture four scenes at each speed. TEST_URL and CAPTURE_DIR override the defaults. The fixture supplies stock, resources and gold, sleeps the browser RAF loop and drives Phaser Game.step at 24 Hz, encoding rendered canvas frames and saving timestamps and actor positions. This checks animation at reproducible intervals, not device frame rates.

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
