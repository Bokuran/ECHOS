const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (err) => errors.push(String(err)));
    await p.goto(process.argv[2] || "http://localhost:5189");
    await p.waitForFunction(() => window.game?.scene.scenes[0]?.world);
    const stats = await p.evaluate(() => {
      const check = (v, m) => {
        if (!v) throw Error(m);
      };
      game.loop.sleep();
      const a = game.scene.scenes[0],
        s = echos.getState();
      const pixels = game.textures.get("motion").getSourceImage();
      const c = document.createElement("canvas");
      c.width = pixels.width;
      c.height = pixels.height;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(pixels, 0, 0);
      const rows = [];
      for (let i = 0; i < 166; i++) {
        if ([7, 15, 23, 116].includes(i) || (i >= 46 && i < 48)) continue;
        const rgba = ctx.getImageData(
          (i % 8) * 192,
          Math.floor(i / 8) * 192,
          192,
          192,
        ).data;
        let min = 192,
          max = 0;
        for (let j = 3; j < rgba.length; j += 4)
          if (rgba[j] > 110) {
            const y = Math.floor(j / 768);
            min = Math.min(y, min);
            max = Math.max(y, max);
          }
        check(max === 183, "sole " + i + " " + max);
        rows.push([i, 184 - min]);
      }
      for (const ids of [
        [
          64, 65, 66, 67, 80, 81, 82, 83, 121, 122, 123, 124, 138, 139, 140,
          141,
        ],
        [
          68, 69, 70, 71, 84, 85, 86, 87, 125, 126, 127, 128, 142, 143, 144,
          145,
        ],
        [
          72, 73, 74, 75, 88, 89, 90, 91, 129, 130, 131, 132, 146, 147, 148,
          149,
        ],
        [
          76, 77, 78, 79, 92, 93, 94, 95, 133, 134, 135, 136, 150, 151, 152,
          153,
        ],
        [117, 118, 119, 120, 154, 155, 156, 157],
        [0, 48, 99, 158, 159, 160, 161],
        [8, 52, 103, 162, 163, 164, 165],
        [16, 56, 107, 60, 61, 62, 63],
        [24, 25, 26],
        [28, 29, 30, 40],
        [32, 33, 34],
        [36, 37, 38, 41],
        [0, 1, 2, 3, 4, 48, 49, 50, 51],
        [8, 9, 10, 11, 12, 52, 53, 54, 55],
        [16, 17, 18, 19, 20, 56, 57, 58, 59],
      ]) {
        const heights = ids.map((i) => rows.find((v) => v[0] === i)[1]);
        check(
          Math.max(...heights) - Math.min(...heights) <= 8,
          "standing height " + ids + " " + heights,
        );
      }
      s.gold = 5000;
      s.paused = true;
      echos.showTab("workers");
      const draw = (id) => a.world.draw(a.live, s, "wood", id, 1 / 60);
      const actors = () =>
        a.world.pool.filter((o) => o.visible && o.name.startsWith("worker-"));
      draw();
      check(actors().length === 0, "phantom");
      document.querySelector('[data-hire="wood"]').click();
      echos.sendExpedition("wood");
      const id = s.workers[0].id;
      echos.sendExpedition("wood", id);
      const [t, u] = s.expeditions;
      for (let i = 0; i <= 600; i++) {
        t.remaining = t.duration * (1 - i / 600);
        u.remaining = u.duration * (1 - i / 600);
        s.time += 0.08;
        draw(null);
        const list = actors();
        check(list.length === 2, "pair " + i);
        check(list[0].depth < list[1].depth, "depth");
        check(
          list.every(
            (o) =>
              o.originY === 184 / 192 &&
              o.scaleX === 112 / 144 &&
              o.scaleY === o.scaleX,
          ),
          "worker anchor",
        );
      }
      t.remaining = t.duration * 0.5;
      u.remaining = u.duration * 0.5;
      s.time += 2;
      draw(null);
      const x = a.world.cam;
      for (let j = 0; j < 90; j++) {
        const old = a.world.cam;
        draw(id);
        check(Math.abs(old - a.world.cam) < 32, "camera jump");
      }
      check(Math.abs(a.world.cam - x - 185) < 3, "follow");
      for (let j = 0; j < 4; j++)
        for (const stage of ["enter", "browse", "leave"])
          for (let i = 0; i < 40; i++) {
            s.customers = [
              {
                id: j,
                kind: "ring",
                slot: 0,
                x: 454 + i,
                stage,
                timer: i * 0.05,
                bought: true,
                aisleTime: stage === "enter" ? 0.04 * i + 0.04 : 3,
              },
            ];
            a.art.draw(s, a.live);
            const o = a.art.customers[0];
            check(
              o.visible &&
                o.texture.key === "motion" &&
                o.scaleX === 0.76 &&
                o.scaleY === 0.76 &&
                o.originY === 184 / 192,
              "visitor anchor",
            );
          }
      const smith = a.art.smith;
      s.craftDestination = "shelf";
      s.duration = 1;
      for (const [phase, elapsed, tex] of [
        ["idle", 0, "motion"],
        ["walkToFurnace", 0.5, "echos-forge-atlas"],
        ["stock", 0.96, "motion"],
        ["store", 0.8, "motion"],
        ["returnToIdle", 0.4, "echos-forge-atlas"],
      ]) {
        Object.assign(s, { phase, elapsed });
        a.art.draw(s, a.live);
        check(
          smith.texture.key === tex &&
            smith.scaleX === 1 &&
            smith.originY === (tex === "motion" ? 184 : 172) / 192,
          "smith texture or anchor " + phase,
        );
        const frame = smith.frame;
        a.art.draw(s, a.live);
        check(smith.frame === frame, "pose reset");
      }
      return rows;
    });
    assert.deepEqual(errors, []);
    console.log("PASS", stats.length, "frames");
  } finally {
    await b.close();
  }
})();
