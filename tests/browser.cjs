const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 390, height: 844 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)))
      .on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      })
      .on("requestfailed", (r) => errors.push(r.url()));
    await p.goto(process.argv[2] || "http://localhost:5189");
    await p
      .waitForFunction(() => window.game?.scene.scenes[0]?.world, null, {
        timeout: 12000,
      })
      .catch(() => {
        throw Error(errors);
      });
    await p.evaluate(() => {
      let s = echos.getState();
      s.gold = 3000;
      s.destination = "bag";
      echos.advance(23);
      s.destination = "shelf";
      echos.advance(18);
      s.paused = true;
      echos.showTab("workers");
    });
    let click = (s) => p.locator(s).first().click({ timeout: 3000 });
    await click("#team");
    for (let k of ["wood", "ore", "leather", "wood"])
      await click("[data-hire=" + k + "]");
    await click("#live");
    await click("#tab-trips");
    await click("#dispatch-all");
    await p.evaluate(() => {
      let s = echos.getState();
      s.paused = false;
      echos.advance(17);
      s.paused = true;
    });
    for (let [width, height] of [
      [360, 800],
      [390, 844],
      [412, 915],
      [1280, 720],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      for (let tab of ["forge", "trips", "workers", "bag", "shop"]) {
        await click("#tab-" + tab);
        await p.waitForTimeout(350);
        if (["workers", "forge"].includes(tab)) {
          const box = await p.locator("canvas").boundingBox();
          assert(box.width > 300 && box.height > 160);
          assert(
            await p.evaluate(
              (tab) =>
                game.scene.scenes[0].children.list.some(
                  (o) =>
                    o.visible &&
                    o.texture?.key ===
                      (tab === "forge" ? "echos-forge-room" : "wood"),
                ),
              tab,
            ),
          );
        }
        let d = await p.evaluate(() => [
          document.body.scrollWidth,
          document.body.scrollHeight,
          ...Array.from(document.images)
            .filter((i) => !i.naturalWidth)
            .map((i) => i.src),
        ]);
        if (d[0] > width || d.length > 2) errors.push([width, tab, d]);
        await p.screenshot({
          path: "screenshots/" + width + "-" + tab + ".png",
        });
      }
    }
    console.log(errors);
    await p.evaluate(() => {
      let s = echos.getState();
      let a = game.scene.scenes[0];
      const before = a.children.length;
      const timers = a.time._active.length + a.events.listenerCount("update");
      for (let i = 0; i < 200; i++) {
        echos.showTab("forge");
        echos.showTab("workers");
        a.world.draw(a.live, s, "wood", undefined);
      }
      assertStable();
      function assertStable() {
        if (
          a.children.length !== before ||
          a.time._active.length + a.events.listenerCount("update") !== timers
        )
          throw Error("unbounded objects");
      }
    });

    await click("#tab-workers");
    for (const n of [1, 2, 4]) {
      await click('#screen-workers [data-speed="' + n + '"]');
      assert.equal(await p.evaluate(() => echos.getState().speed), n);
    }
    await click('#screen-workers [data-speed="1"]');
    await click("[data-watch=ore]");
    await p.waitForTimeout(300);
    await p.screenshot({ path: "screenshots/mine.png" });
    await click("[data-watch=leather]");
    await p.waitForTimeout(300);
    await p.screenshot({ path: "screenshots/hunt.png" });
    await p.evaluate(() => {
      for (let i = 0; i < 100; i++) echos.showTab(i % 2 ? "workers" : "forge");
      let s = echos.getState();
      s.paused = false;
      echos.advance(150);
      s.paused = true;
      echos.showTab("bag");
    });
    assert.equal(await p.locator("canvas").count(), 1);
    await p.selectOption("#gear-target", { index: 1 });
    await click("[data-detail]");
    await click("[data-equip]");
    assert(
      await p.evaluate(
        () =>
          echos.getState().workers[0].gear &&
          Object.values(echos.getState().workers[0].gear).some(Boolean),
      ),
    );
    await click("#tab-shop");
    await click("#settings");
    p.once("dialog", (d) => d.accept());
    await click("#reset");
    assert.equal(await p.evaluate(() => echos.getState().workers.length), 0);
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
