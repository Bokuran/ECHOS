# 0.8.1 · Visual quality and animation

## 0.8.2 · Единый стиль и анимация

- Отдельные фазы походки, оплаты и ухода со свёртком для всех посетителей. Моргание, привязка груза и предметов к позам.
- Бран поднимает товар к полке. Рабочие собирают и выгружают ресурсы. Охотница подкрадывается, оленёнок бежит.
- Переработаны иконки, карточки и ширина рабочей области. Добавлена закрытая от обычной навигации лаборатория через ?lab=1.
- Сохранены экономика и правила. Добавлены проверки клипов и смены атласов в Phaser.

- Normalized visitor gait and idle frames. A FIFO queue outside reserves the doorway until the outgoing customer clears it. Purchase timings and rewards are unchanged.
- Registered the hammer face, carried goods and delivery endpoints. Expedition sprites now appear along the actual outdoor route only.
- Introduced stable party positions, shared road coordinates and continuous scenery. The follow view renders nearby parties in depth order. Empty routes no longer spawn an actor.
- Added separate loaded and unloaded walk cycles, larger scenes and responsive party controls.
- Added simulation tests, decoded sprite checks, browser camera checks and deterministic video capture.

# 0.8.0 • Living World

- Six expedition environments and a follow view driven by the existing simulation clock.
- Profession and deer animations, destructible resource visuals, carried loot and animated visitors.
- Five themed screens with compact mobile route and party selectors, equipment comparisons and shop settings.
- Added route continuity, simultaneous payout and 24-hour accounting regression tests.
- Run the optional browser suite with Chrome and Playwright installed. Start Vite, then run `node tests/browser.cjs http://localhost:5173`. Screenshots go to screenshots/. The test supplies gold in the browser fixture to cover all hires.
