const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await b.newPage({ viewport: { width: 1366, height: 850 } });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.goto((process.argv[2] || "http://localhost:5189/") + "?lab=1");
    await page.waitForFunction(
      () => document.querySelector("#strip button"),
      null,
      { timeout: 8500 },
    );
    const stats = await page.evaluate(async () => {
      const lab = game.scene.scenes[0];
      const results = [];
      const select = (name, val) => {
        const el = document.getElementById(name);
        el.value = val;
        el.dispatchEvent(new Event("change"));
      };
      const keys = (id) =>
        Array.from(document.getElementById(id).options, (o) => o.value);
      const click = (id) => document.getElementById(id).click();
      function check(cond, msg) {
        if (!cond) throw Error(msg);
      }
      document.getElementById("fps").value = "24";
      const objects = lab.children.length;
      for (const key of keys("actor")) {
        select("actor", key);
        select("compare", keys("clip")[0]);
        let scale = null;
        for (const action of keys("clip")) {
          select("clip", action);
          const seq = lab.frames;
          const frames = new Set();
          const o = lab.pair[0];
          await new Promise((resolve) => {
            const start = performance.now();
            function frame() {
              frames.add(Number(o.frame.name));
              if (
                (performance.now() - start > Math.max(260, seq.length * 100) &&
                  frames.size === new Set(seq).size) ||
                performance.now() - start > 2200
              )
                resolve();
              else requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
          });
          check(
            frames.size === new Set(seq).size,
            "play " + key + " " + action + " " + [...frames],
          );
          document.querySelector("#strip button").click();
          for (const f of seq) {
            scale ??= o.scaleX;
            check(
              Number(o.frame.name) === f && o.texture.has(f),
              "step " + key + " " + f,
            );
            check(
              o.scaleX === scale &&
                o.scaleY === scale &&
                o.originY ===
                  (o.texture.key === "echos-forge-atlas" ? 172 : 184) / 192,
              "pivot",
            );
            const left = o.flipX;
            click("reverse");
            check(o.flipX !== left, "flip");
            click("reverse");
            click("next");
          }
          click("prev");
          check(Number(o.frame.name) === seq.at(-1), "back");
          check(
            !lab.playing &&
              lab.pair[1].visible &&
              objects === lab.children.length,
            "reuse",
          );
          click("play");
          results.push([key, action, seq.length]);
        }
      }
      select("actor", "archer");
      select("clip", "walk");
      select("compare", "parcel");
      select("room", "gate");
      return {
        clips: results.length,
        actors: keys("actor").length,
        frames: results.reduce((a, r) => a + r[2], 0),
        objects,
      };
    });
    console.log(stats);
    await page.screenshot({ path: "screenshots/lab.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: "screenshots/lab-mobile.png",
      fullPage: true,
    });
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
