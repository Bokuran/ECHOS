const { chromium } = require("playwright"),
  fs = require("fs"),
  { spawn, execFileSync } = require("child_process"),
  assert = require("assert");
const bin = execFileSync("python", [
  "-c",
  "import imageio_ffmpeg as ff;print(ff.get_ffmpeg_exe())",
])
  .toString()
  .trim();
const addr = process.env.TEST_URL || "http://localhost:5189";
const rate = 24;
fs.mkdirSync(process.env.CAPTURE_DIR || "screenshots", { recursive: true });
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  try {
    for (const speed of process.argv.slice(2).map(Number)) {
      for (const k of (process.env.SCENES || "forge,wood,ore,leather").split(
        ",",
      )) {
        let p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
          errors = [];
        p.on("pageerror", (e) => errors.push(String(e))).on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        await p.goto(addr);
        await p.waitForFunction(() => window.game?.scene.scenes[0]?.world);
        await p.evaluate(
          ({ k, speed, rate }) => {
            game.loop.sleep();
            let s = echos.getState();
            let seed = 9;
            Math.random = () =>
              (seed = (seed * 16807) % 2147483647) / 2147483647;
            s.speed = speed;
            s.gold = 4000;
            if (k === "forge") {
              s.materials = { wood: 60, ore: 60, leather: 60 };
              s.nextArrival = 0.2;
              for (let i = 0; i < 3; i++)
                s.shelf.push({
                  id: 900 + i,
                  kind: ["sword", "armor", "ring"][i],
                  price: 15,
                  quality: "common",
                  bonus: 1,
                });
            } else {
              echos.showTab("workers");
              document.querySelector('[data-watch="' + k + '"]').click();
              echos.sendExpedition(k);
              if (k === "wood") {
                document.querySelector('[data-hire="wood"]').click();
                echos.sendExpedition(k, s.workers[0].id);
              }
            }
            window.data = [];
            window.capture = (i) => {
              game.step(1000 + (i * 1000) / rate, 1000 / rate);
              const a = game.scene.scenes[0],
                actors = a.children.list
                  .filter((o) => o.visible && o.texture?.key === "motion")
                  .map((o) => [o.frame.name, o.x, o.y, o.scaleX, o.name]);
              data.push([
                s.time,
                s.phase,
                s.customers.map((c) => [c.id % 4, c.stage, c.bought]),
                actors,
                s.completedTrips,
                a.world.cam,
              ]);
              return game.canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
            };
          },
          { speed, k, rate },
        );
        let name = (process.env.CAPTURE_DIR || "screenshots") + "/" + k + speed;
        const ff = spawn(
          bin,
          [
            "-loglevel",
            "error",
            "-y",
            "-f",
            "image2pipe",
            "-framerate",
            String(rate),
            "-vcodec",
            "mjpeg",
            "-i",
            "-",
            "-pix_fmt",
            "yuv420p",
            "-vcodec",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            name + ".mp4",
          ],
          { stdio: ["pipe", "ignore", "inherit"] },
        );
        const done = new Promise((res) => ff.on("close", res));
        let count = Math.ceil(
          ({ wood: 50, ore: 74, leather: 62, forge: 74 }[k] * rate) / speed,
        );
        for (let start = 0; start < count; start += 12) {
          let frames = await p.evaluate(
            ([i, n]) => Array.from({ length: n }, (_, j) => capture(i + j)),
            [start, Math.min(12, count - start)],
          );
          for (let jpg of frames)
            if (!ff.stdin.write(Buffer.from(jpg, "base64")))
              await new Promise((r) => ff.stdin.once("drain", r));
        }
        ff.stdin.end();
        assert.equal(await done, 0);
        const d = await p.evaluate(() => data);
        fs.writeFileSync(name + ".json", JSON.stringify(d));
        console.log(name, count, d.at(-1)[0], errors);
        assert.equal(d.at(-1)[4], k === "wood" ? 2 : k === "forge" ? 0 : 1);
        assert(
          d.every((f) =>
            f[3].every((o) => o[3] === (k === "forge" ? 0.76 : 112 / 144)),
          ),
        );
        assert(!errors.length);
        await p.close();
      }
    }
  } finally {
    await b.close();
  }
})();
