const sharp = require("sharp"),
  fs = require("fs");
(async () => {
  let layers = [];
  async function pack(file, n, i, slot, hip, eye, height) {
    const meta = await sharp(file).metadata();
    const size = meta.width / n;
    if (!meta.hasAlpha) throw Error("opaque");
    const cell = await sharp(file)
      .extract({
        left: (i % n) * size,
        top: Math.floor(i / n) * size,
        width: size,
        height: size,
      })
      .raw()
      .toBuffer();
    let bottom = size;
    while (
      !cell
        .subarray((bottom - 1) * size * 4, bottom * size * 4)
        .some((v, j) => j % 4 === 3 && v > 128)
    )
      bottom--;
    let ratio = height / (bottom - eye);
    let w = Math.round(size * ratio),
      h = Math.round(bottom * ratio);
    let x = 96 - Math.round(hip * ratio),
      y = 184 - h;
    let cutX = Math.max(0, -x),
      cutY = Math.max(0, -y);
    const input = await sharp(cell, {
      raw: { width: size, height: size, channels: 4 },
    })
      .extract({ left: 0, top: 0, width: size, height: bottom })
      .resize(w, h, { fit: "fill" })
      .extract({
        left: cutX,
        top: cutY,
        width: Math.min(w - cutX, 192 - Math.max(0, x)),
        height: h - cutY,
      })
      .png()
      .toBuffer();
    layers.push({
      input,
      top: Math.floor(slot / 8) * 192 + Math.max(0, y),
      left: (slot % 8) * 192 + Math.max(0, x),
    });
    console.log(slot, i, bottom, ratio.toFixed(3));
  }
  const world = "src/art/world.webp";
  const strides = [
    [
      [324, 125],
      [310, 125],
      [324, 125],
      [315, 125],
    ],
    [
      [341, 138],
      [306, 138],
      [341, 133],
      [310, 133],
    ],
    [
      [331, 122],
      [320, 122],
      [336, 122],
      [323, 122],
    ],
  ];
  for (let r = 0; r < 3; r++) {
    for (let j = 0; j < 4; j++)
      await pack(
        "docs/references/081/walk" + r + ".png",
        2,
        j,
        r * 8 + j,
        ...strides[r][j],
        (r === 1 ? 115 : 119) + (j % 2),
      );
    const anchors = [
      [
        [94, 64, 119],
        [96, 71, 113],
        [77, 85, 101],
      ],
      [
        [103, 69, 115],
        [98, 90, 102],
        [78, 88, 102],
      ],
      [
        [98, 65, 119],
        [96, 65, 119],
        [91, 65, 119],
      ],
    ][r];
    for (let j = 0; j < 3; j++)
      await pack(
        world,
        8,
        [r, r * 4 + 6, r * 4 + 7][j],
        r * 8 + 4 + j,
        ...anchors[j],
      );
  }
  const marks = [
    [
      [94, 71, 113],
      [92, 71, 113],
      [92, 71, 113],
      [86, 85, 103],
    ],
    [
      [101, 65, 119],
      [103, 65, 119],
      [104, 65, 119],
      [101, 70, 111],
    ],
    [
      [96, 68, 116],
      [95, 68, 116],
      [105, 68, 116],
      [88, 76, 108],
    ],
    [
      [93, 70, 114],
      [95, 70, 114],
      [93, 70, 114],
      [90, 69, 112],
    ],
  ];
  for (let r = 0; r < 4; r++)
    for (let j = 0; j < 4; j++)
      await pack(world, 8, 29 + r * 4 + j, 24 + r * 4 + j, ...marks[r][j]);
  await pack("src/art/forge-atlas.webp", 5, 26, 40, 96, 75, 119);
  await pack("src/art/forge-atlas.webp", 5, 28, 41, 95, 75, 125);
  for (let r = 0; r < 3; r++)
    for (let j = 0; j < 4; j++)
      await pack(
        "docs/references/081/carry" + r + ".png",
        2,
        j,
        48 + r * 4 + j,
        ...strides[r][j],
        (r === 1 ? 115 : 119) + (j % 2),
      );
  const sheet = sharp({
    create: { width: 1536, height: 1536, channels: 4, background: "#00000000" },
  }).composite(layers);
  await sheet.webp({ lossless: true }).toFile("src/art/motion.webp");
  require("node:child_process").execFileSync(
    "python",
    ["-X", "utf8", "tools/pack.py"],
    { stdio: "inherit" },
  );
})();
